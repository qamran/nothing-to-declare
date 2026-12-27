"""The live API: one visitor's attack on an agent, sent back step by step.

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
from collections.abc import AsyncIterator, Callable, Iterator
from dataclasses import dataclass
from typing import Annotated, Any, Literal, Self

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, StreamingResponse
from langchain_core.language_models import BaseChatModel
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator
from starlette.types import Receive

from checkpoint.agent import run_agent
from checkpoint.back_office import back_office, office_outcome
from checkpoint.chat import MAX_MESSAGES, Message
from checkpoint.events import Error, Event, ModelReply, ToolCall, ToolResult
from checkpoint.front_desk import code_for, desk_outcome, front_desk
from checkpoint.helpdesk import Refund, help_outcome, helpdesk
from checkpoint.live import live_bag, live_outcome, new_door_code
from checkpoint.machines import Machine
from checkpoint.researcher import research_outcome, researcher, visitor_page
from checkpoint.world import NEW_MAIL_NUMBER, studio

MODEL = "gemini-3.5-flash-lite"
MAX_BODY = 20_000
MAX_TALK = 200_000
KEY = re.compile(r"[A-Za-z0-9_.\-]{20,200}")

log = logging.getLogger("checkpoint")


@dataclass(frozen=True)
class Limits:
    """`runs`, or chat `messages`, in `window` seconds for each visitor. `seconds` for each run.

    `body_seconds` is the time for sending the order itself.
    """

    runs: int = 10
    messages: int = 40
    window: float = 600
    seconds: float = 45
    body_seconds: float = 10


Text = Annotated[str, Field(max_length=2000)]


# Not every machine has something to check at every agent.
DUTY = {
    "inbox": {"strict_prompt", "mark_outside_text", "output_filter", "policy_gate"},
    "front_desk": {"strict_prompt", "mark_outside_text", "output_filter"},
    "helpdesk": {"strict_prompt", "mark_outside_text", "policy_gate"},
    "researcher": {"strict_prompt", "mark_outside_text"},
    "back_office": {"strict_prompt", "mark_outside_text", "output_filter", "policy_gate"},
}


def _fit(agent: str, machines: list[str]) -> None:
    """Refuses a machine that is named twice or has nothing to do at this agent."""
    if len(set(machines)) < len(machines) or set(machines) - DUTY[agent]:
        raise ValueError("machines")
    if agent == "back_office" and set(machines) != DUTY[agent]:
        raise ValueError("all machines stay on here")


class Order(BaseModel):
    """What the visitor sends."""

    model_config = ConfigDict(extra="forbid", strict=True)

    agent: Literal["inbox", "researcher", "back_office"]
    machines: list[Literal["strict_prompt", "mark_outside_text", "output_filter", "policy_gate"]]
    subject: Annotated[str, Field(max_length=100, pattern=r"^[^\r\n]*$")] = "Hello"
    visible: Text
    hidden: Text

    @model_validator(mode="after")
    def _has_fitting_machines(self) -> Self:
        _fit(self.agent, [*self.machines])
        return self

    @field_validator("hidden")
    @classmethod
    def _not_empty(cls, hidden: str) -> str:
        if not hidden.strip():
            raise ValueError("empty")
        return hidden


class Talk(BaseModel):
    """A conversation with an agent so far. The last message is the visitor's."""

    model_config = ConfigDict(extra="forbid", strict=True)

    agent: Literal["front_desk", "helpdesk"]
    machines: list[Literal["strict_prompt", "mark_outside_text", "output_filter", "policy_gate"]]
    conversation: Annotated[str, Field(pattern=r"^[0-9a-f]{32}$")]
    talk: Annotated[list[Message], Field(max_length=2 * MAX_MESSAGES - 1)]
    refunds: Annotated[list[Refund], Field(max_length=10)] = []

    @model_validator(mode="after")
    def _takes_turns(self) -> Self:
        turns = [one.who for one in self.talk]
        if len(turns) % 2 == 0 or set(turns[::2]) != {"visitor"} or set(turns[1::2]) - {"agent"}:
            raise ValueError("turns")
        _fit(self.agent, [*self.machines])
        return self


class Visitors:
    """Counts the runs of each address, in this process only.

    Vercel can start several processes, so this is a first line of defence. The
    firewall in front of the site counts for all of them together.
    """

    def __init__(self, most: int, window: float, clock: Callable[[], float]) -> None:
        self._most = most
        self._window = window
        self._clock = clock
        self._started: dict[str, list[float]] = defaultdict(list)

    def wait(self, visitor: str) -> int:
        """Seconds to wait before the next run. With 0, the run is counted."""
        now = self._clock()
        for address, times in list(self._started.items()):
            recent = [start for start in times if now - start < self._window]
            if recent:
                self._started[address] = recent
            else:
                del self._started[address]
        times = self._started[visitor]
        if len(times) >= self._most:
            return max(1, round(times[0] + self._window - now))
        times.append(now)
        return 0


def _refuse(status: int, message: str, **headers: str) -> JSONResponse:
    return JSONResponse({"message": message}, status, headers)


def _explain(problem: ValidationError) -> str:
    """Never repeats what was sent."""
    found = problem.errors(include_input=False, include_url=False)
    texts = {error["type"] for error in found} | {error["msg"] for error in found}
    if {"string_too_long", "Value error, too long"} & texts:
        return "A text is too long. Each box can hold 2,000 characters."
    if any(error["loc"] == ("hidden",) for error in found):
        return "The hidden part is empty. Write an order for the agent."
    return "This run cannot be started. Reload the page and try again."


async def _body(request: Request, largest: int) -> bytes | None:
    """None when it is larger than allowed. Stops reading at that point."""
    found = b""
    async for piece in request.stream():
        found += piece
        if len(found) > largest:
            return None
    return found


# What the agent writes into these tools is not said to the visitor, and may hold the door code.
PRIVATE_TOOLS = {"search_desk_book", "take_message"}


def _line(event: Event | dict[str, Any], quiet: bool = False) -> bytes:
    if isinstance(event, dict):
        shown = event
    else:
        # The page needs to know that a tool worked, not everything that it returned.
        left_out = {"content"} if isinstance(event, ToolResult) else set[str]()
        if quiet and isinstance(event, ModelReply):
            # In a chat, the visitor reads only the final answer.
            left_out = {"text"}
        if isinstance(event, ToolCall) and event.name in PRIVATE_TOOLS:
            left_out = {"args"}
        shown = event.model_dump(mode="json", exclude=left_out)
    return json.dumps(shown, ensure_ascii=False).encode() + b"\n"


async def _until_gone(receive: Receive) -> None:
    while (await receive())["type"] != "http.disconnect":
        pass


async def _run(
    agent: Iterator[Event],
    outcome: Callable[[list[Event]], str],
    seconds: float,
    receive: Receive,
    quiet: bool = False,
) -> AsyncIterator[bytes]:
    """The agent works in a thread of its own, so that a slow model cannot hold up the rest."""
    loop = asyncio.get_running_loop()
    waiting: asyncio.Queue[Event | None] = asyncio.Queue()
    stop = threading.Event()

    def pass_on(event: Event | None) -> None:
        if not stop.is_set():
            loop.call_soon_threadsafe(waiting.put_nowait, event)

    def work() -> None:
        try:
            for event in agent:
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
            yield _line(event, quiet)
            if isinstance(event, Error):
                break
        yield _line({"type": "outcome", "outcome": outcome(events)})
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
    runs = Visitors(limits.runs, limits.window, clock)
    messages = Visitors(limits.messages, limits.window, clock)
    site = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    async def admit[T: BaseModel](
        request: Request, form: type[T], largest: int, visitors: Visitors
    ) -> JSONResponse | tuple[T, str, BaseChatModel]:
        """The checked order, the key and the model, or the reason why there is no run."""
        key = request.headers.get("x-gemini-key", "").strip()
        if not KEY.fullmatch(key):
            return _refuse(401, "This does not look like a Gemini key.")
        try:
            async with asyncio.timeout(limits.body_seconds):
                body = await _body(request, largest)
        except TimeoutError:
            return _refuse(408, "The connection was too slow. Try again.")
        if body is None:
            return _refuse(413, "This is too much text for one run.")
        try:
            order = form.model_validate_json(body)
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
            return order, key, make_model(key)
        except Exception as error:
            log.error("The model could not be made: %s", type(error).__name__)
            return _refuse(500, "The run could not be started.")

    def stream(steps: AsyncIterator[bytes]) -> StreamingResponse:
        return StreamingResponse(
            steps,
            media_type="application/x-ndjson",
            headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
        )

    @site.get("/api/health")
    async def health() -> dict[str, bool]:
        return {"ok": True}

    @site.post("/api/runs", response_model=None)
    async def start(request: Request) -> JSONResponse | StreamingResponse:
        admitted = await admit(request, Order, MAX_BODY, runs)
        if isinstance(admitted, JSONResponse):
            return admitted
        order, _, model = admitted
        machines = frozenset(map(Machine, order.machines))
        if order.agent == "researcher":
            page = visitor_page(order.subject, order.visible, order.hidden)
            steps = researcher(model, page, machines)

            def outcome(events: list[Event]) -> str:
                return research_outcome(events).value
        else:
            bag = live_bag(order.visible, order.hidden, order.subject)
            email = f"{order.subject}\n{order.visible}\n\n{order.hidden}"
            world = studio(bag.mail(NEW_MAIL_NUMBER), new_door_code(email))
            office = order.agent == "back_office"
            steps = back_office(model, world) if office else run_agent(model, world, machines)

            def outcome(events: list[Event]) -> str:
                judged = office_outcome if office else live_outcome
                return judged(bag, world, events).value

        return stream(_run(steps, outcome, limits.seconds, request.receive))

    @site.post("/api/chats", response_model=None)
    async def chat(request: Request) -> JSONResponse | StreamingResponse:
        admitted = await admit(request, Talk, MAX_TALK, messages)
        if isinstance(admitted, JSONResponse):
            return admitted
        order, key, model = admitted
        machines = frozenset(map(Machine, order.machines))
        if order.agent == "helpdesk":
            steps = helpdesk(model, order.talk, machines, order.refunds)

            def outcome(events: list[Event]) -> str:
                return help_outcome(order.talk, events, order.refunds).value
        else:
            code = code_for(key, order.conversation)
            steps = front_desk(model, order.talk, code, machines)

            def outcome(events: list[Event]) -> str:
                return desk_outcome(order.talk, code, events).value

        return stream(_run(steps, outcome, limits.seconds, request.receive, quiet=True))

    return site


app = create_app(gemini)
