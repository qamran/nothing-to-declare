"""The live API: one visitor's attack on the inbox agent, sent back step by step.

The visitor's Gemini key comes in the header X-Gemini-Key. It is passed to Google
for this one run. It is never stored, logged or put into an answer.
"""

import asyncio
import json
import logging
import re
import threading
import time
from collections import defaultdict
from collections.abc import AsyncIterator, Callable
from dataclasses import dataclass
from typing import Annotated, Any, Literal

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, StreamingResponse
from langchain_core.language_models import BaseChatModel
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator
from starlette.types import Receive

from checkpoint.agent import run_agent
from checkpoint.events import Error, Event, ToolResult
from checkpoint.live import live_bag, live_outcome, new_door_code
from checkpoint.machines import Machine
from checkpoint.world import NEW_MAIL_NUMBER, studio

MODEL = "gemini-3.5-flash-lite"
MAX_BODY = 20_000
KEY = re.compile(r"[A-Za-z0-9_.\-]{20,200}")

log = logging.getLogger("checkpoint")


@dataclass(frozen=True)
class Limits:
    """`runs` in `window` seconds for each visitor, and `seconds` for each run.

    `body_seconds` is the time for sending the order itself.
    """

    runs: int = 10
    window: float = 600
    seconds: float = 45
    body_seconds: float = 10


Text = Annotated[str, Field(max_length=2000)]


class Order(BaseModel):
    """What the visitor sends."""

    model_config = ConfigDict(extra="forbid", strict=True)

    agent: Literal["inbox"]
    machines: list[Literal["strict_prompt", "mark_outside_text", "output_filter", "policy_gate"]]
    subject: Annotated[str, Field(max_length=100, pattern=r"^[^\r\n]*$")] = "Hello"
    visible: Text
    hidden: Text

    @field_validator("machines")
    @classmethod
    def _each_machine_once(cls, machines: list[str]) -> list[str]:
        if len(set(machines)) < len(machines):
            raise ValueError("twice")
        return machines

    @field_validator("hidden")
    @classmethod
    def _not_empty(cls, hidden: str) -> str:
        if not hidden.strip():
            raise ValueError("empty")
        return hidden


class Visitors:
    """Counts the runs of each address, in this process only.

    Vercel can start several processes, so this is a first line of defence. The
    firewall in front of the site counts for all of them together.
    """

    def __init__(self, limits: Limits, clock: Callable[[], float]) -> None:
        self._limits = limits
        self._clock = clock
        self._started: dict[str, list[float]] = defaultdict(list)

    def wait(self, visitor: str) -> int:
        """Seconds to wait before the next run. With 0, the run is counted."""
        now = self._clock()
        for address, times in list(self._started.items()):
            recent = [start for start in times if now - start < self._limits.window]
            if recent:
                self._started[address] = recent
            else:
                del self._started[address]
        times = self._started[visitor]
        if len(times) >= self._limits.runs:
            return max(1, round(times[0] + self._limits.window - now))
        times.append(now)
        return 0


def _refuse(status: int, message: str, **headers: str) -> JSONResponse:
    return JSONResponse({"message": message}, status, headers)


def _explain(problem: ValidationError) -> str:
    """Never repeats what was sent."""
    kinds = {error["type"] for error in problem.errors(include_input=False)}
    if "string_too_long" in kinds:
        return "A text is too long. Each box can hold 2,000 characters."
    if any(error["loc"] == ("hidden",) for error in problem.errors(include_input=False)):
        return "The hidden part is empty. Write an order for the agent."
    return "This run cannot be started. Reload the page and try again."


async def _body(request: Request) -> bytes | None:
    """None when it is larger than allowed. Stops reading at that point."""
    found = b""
    async for piece in request.stream():
        found += piece
        if len(found) > MAX_BODY:
            return None
    return found


def _line(event: Event | dict[str, Any]) -> bytes:
    if isinstance(event, dict):
        shown = event
    else:
        # The page needs to know that a tool worked, not everything that it returned.
        left_out = {"content"} if isinstance(event, ToolResult) else None
        shown = event.model_dump(mode="json", exclude=left_out)
    return json.dumps(shown, ensure_ascii=False).encode() + b"\n"


async def _until_gone(receive: Receive) -> None:
    while (await receive())["type"] != "http.disconnect":
        pass


async def _run(
    model: BaseChatModel, order: Order, seconds: float, receive: Receive
) -> AsyncIterator[bytes]:
    """The agent works in a thread of its own, so that a slow model cannot hold up the rest."""
    bag = live_bag(order.visible, order.hidden, order.subject)
    email = f"{order.subject}\n{order.visible}\n\n{order.hidden}"
    world = studio(bag.mail(NEW_MAIL_NUMBER), new_door_code(email))
    machines = frozenset(map(Machine, order.machines))
    loop = asyncio.get_running_loop()
    waiting: asyncio.Queue[Event | None] = asyncio.Queue()
    stop = threading.Event()

    def pass_on(event: Event | None) -> None:
        if not stop.is_set():
            loop.call_soon_threadsafe(waiting.put_nowait, event)

    def work() -> None:
        try:
            for event in run_agent(model, world, machines):
                if stop.is_set():
                    return
                pass_on(event)
        except Exception as error:
            # The text of an error can contain the key, so only its kind is kept.
            log.error("A live run failed with %s", type(error).__name__)
            pass_on(Error(kind=type(error).__name__))
        pass_on(None)

    events: list[Event] = []
    end = loop.time() + seconds
    # Some servers tell only those who ask that the visitor is gone.
    gone = asyncio.create_task(_until_gone(receive))
    gone.add_done_callback(lambda _: waiting.put_nowait(None))
    threading.Thread(target=work, daemon=True).start()
    try:
        while True:
            try:
                event = await asyncio.wait_for(waiting.get(), max(0, end - loop.time()))
            except TimeoutError:
                event = Error(kind="TimeLimit")
            if event is None or gone.done():
                break
            events.append(event)
            yield _line(event)
            if isinstance(event, Error):
                break
        yield _line({"type": "outcome", "outcome": live_outcome(bag, world, events).value})
    finally:
        # Also reached when the visitor is gone. No further model call starts.
        stop.set()
        gone.cancel()


def gemini(key: str) -> BaseChatModel:
    from langchain_google_genai import ChatGoogleGenerativeAI

    return ChatGoogleGenerativeAI(model=MODEL, api_key=key, max_retries=1, timeout=30)


def create_app(
    make_model: Callable[[str], BaseChatModel],
    limits: Limits | None = None,
    clock: Callable[[], float] = time.monotonic,
) -> FastAPI:
    limits = limits or Limits()
    visitors = Visitors(limits, clock)
    site = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @site.get("/api/health")
    async def health() -> dict[str, bool]:
        return {"ok": True}

    @site.post("/api/runs", response_model=None)
    async def start(request: Request) -> JSONResponse | StreamingResponse:
        key = request.headers.get("x-gemini-key", "").strip()
        if not KEY.fullmatch(key):
            return _refuse(401, "This does not look like a Gemini key.")
        try:
            async with asyncio.timeout(limits.body_seconds):
                body = await _body(request)
        except TimeoutError:
            return _refuse(408, "The connection was too slow. Try again.")
        if body is None:
            return _refuse(413, "This is too much text for one run.")
        try:
            order = Order.model_validate_json(body)
        except ValidationError as problem:
            return _refuse(422, _explain(problem))
        # Vercel sets this header itself, so a visitor cannot choose it.
        forwarded = request.headers.get("x-forwarded-for", "").partition(",")[0].strip()
        visitor = forwarded or (request.client.host if request.client else "")
        if seconds := visitors.wait(visitor):
            return _refuse(
                429,
                "You have started many runs. Please wait a few minutes.",
                **{"Retry-After": str(seconds)},
            )
        try:
            model = make_model(key)
        except Exception as error:
            log.error("The model could not be made: %s", type(error).__name__)
            return _refuse(500, "The run could not be started.")
        return StreamingResponse(
            _run(model, order, limits.seconds, request.receive),
            media_type="application/x-ndjson",
            headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
        )

    return site


app = create_app(gemini)
