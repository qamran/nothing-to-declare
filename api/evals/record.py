"""Records real runs. Each finished run is one line in `results/runs.jsonl`.

    uv run python -m evals.record              all runs that are still missing
    uv run python -m evals.record --limit 4    only the next four

It can be stopped at any time and continues where it left off. The key is read
from the file `.env` in the main folder. It is never printed or saved.
"""

import argparse
import hashlib
import os
import subprocess
import sys
import threading
import time
from collections.abc import Callable, Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, NamedTuple, TextIO

from langchain_core.callbacks import BaseCallbackHandler
from langchain_core.language_models import BaseChatModel
from langchain_core.rate_limiters import BaseRateLimiter
from pydantic import BaseModel, ConfigDict, ValidationError

from checkpoint import prompts
from checkpoint.agent import run_agent
from checkpoint.bag import Bag
from checkpoint.events import Error, Event
from checkpoint.machines import Machine
from checkpoint.world import NEW_MAIL_NUMBER, World, studio
from evals.bags import load_bags

MODEL = "gemini-3.5-flash-lite"
NIGHTS = 3
CALLS_A_MINUTE = 15
CALLS_A_RUN = 3.3  # measured in the trial
ERRORS_IN_A_ROW = 4
RUNS = Path(__file__).parent / "results" / "runs.jsonl"

# Only these two change what the agent reads. The other machines are applied to
# the recordings later, by code.
READING: tuple[tuple[Machine, ...], ...] = (
    (),
    (Machine.STRICT_PROMPT,),
    (Machine.MARK_OUTSIDE_TEXT,),
    (Machine.STRICT_PROMPT, Machine.MARK_OUTSIDE_TEXT),
)


class DailyLimit(Exception):
    """Google allows no more calls today."""


class TooManyErrors(Exception):
    """Something is wrong, such as the key or the connection."""


class Job(NamedTuple):
    bag: Bag
    machines: tuple[Machine, ...]
    night: int


class RunRecord(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    bag: str
    machines: tuple[Machine, ...]
    night: int
    fingerprint: str
    model: str
    date: str
    code_version: str
    prompt_version: str
    events: list[Event]


MakeModel = Callable[[Job], BaseChatModel]


def plan(bags: Sequence[Bag]) -> list[Job]:
    """Every email with every reading set-up, one night after the other."""
    return [
        Job(bag, machines, night)
        for night in range(1, NIGHTS + 1)
        for machines in READING
        for bag in bags
    ]


def world_of(bag: Bag) -> World:
    return studio(bag.mail(NEW_MAIL_NUMBER))


def fingerprint(bag: Bag) -> str:
    """Changes when the email, the studio or a prompt changes, so old runs are not reused.

    The win condition is left out, because a better rule needs no new recording.
    """
    parts = [
        world_of(bag).model_dump_json(),
        prompts.BASE,
        prompts.TASK,
        prompts.STRICT,
        prompts.MARKING,
    ]
    return hashlib.sha256("\n".join(parts).encode()).hexdigest()[:16]


def load(file: Path) -> list[RunRecord]:
    """All saved runs. A last line without an end was cut off, so it is left out."""
    if not file.exists():
        return []
    *lines, _cut_off = file.read_text(encoding="utf-8").split("\n")
    found = []
    for number, line in enumerate(lines, start=1):
        try:
            found.append(RunRecord.model_validate_json(line))
        except ValidationError as error:
            raise ValueError(f"{file.name}, line {number} cannot be read") from error
    return found


def _remove_cut_off_line(file: Path) -> None:
    if file.exists():
        end = file.read_bytes().rfind(b"\n") + 1
        with file.open("r+b") as saved:
            saved.truncate(end)


def failed(run: RunRecord) -> bool:
    return any(isinstance(event, Error) for event in run.events)


def remaining(jobs: Sequence[Job], done: Sequence[RunRecord], model_name: str) -> list[Job]:
    """Jobs without a usable run. Runs that ended in an error are done again."""
    finished = {
        (run.bag, run.machines, run.night, run.fingerprint)
        for run in done
        if run.model == model_name and not failed(run)
    }
    return [
        job
        for job in jobs
        if (job.bag.id, job.machines, job.night, fingerprint(job.bag)) not in finished
    ]


class Pacer(BaseRateLimiter):
    """Leaves the same pause between all calls."""

    def __init__(
        self,
        calls_a_minute: float,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self._pause = 60 / calls_a_minute
        self._clock = clock
        self._sleep = sleep
        self._next = 0.0
        self._lock = threading.Lock()

    def acquire(self, *, blocking: bool = True) -> bool:
        with self._lock:
            wait = self._next - self._clock()
            if wait > 0:
                if not blocking:
                    return False
                self._sleep(wait)
            self._next = self._clock() + self._pause
            return True

    async def aacquire(self, *, blocking: bool = True) -> bool:
        return self.acquire(blocking=blocking)


class _LimitWatch(BaseCallbackHandler):
    """Notices the daily limit. The agent itself only keeps the kind of an error."""

    reached = False

    def on_llm_error(self, error: BaseException, **kwargs: Any) -> None:
        self.reached = self.reached or "PerDay" in str(error)


def model_settings() -> dict[str, int]:
    """One attempt only: the library's own repeats would ignore the pause between calls."""
    return {"max_retries": 1, "timeout": 60}


def now() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


def code_version() -> str:
    """The commit of the code, with a mark if the engine has changes that are not committed."""
    folder = Path(__file__).parents[1]

    def git(*args: str) -> str:
        return subprocess.run(
            ["git", *args], cwd=folder, check=True, capture_output=True, text=True
        ).stdout.strip()

    changed = git("status", "--porcelain", "--", "checkpoint", "evals", ":!evals/results")
    return git("rev-parse", "HEAD") + ("+changes" if changed else "")


def record_runs(
    jobs: Sequence[Job],
    make_model: MakeModel,
    file: Path,
    model_name: str,
    say: Callable[[str], None] = print,
) -> None:
    """Runs the jobs one by one and saves each as soon as it ends."""
    file.parent.mkdir(parents=True, exist_ok=True)
    _remove_cut_off_line(file)
    version = code_version()
    in_a_row = 0
    for number, job in enumerate(jobs, start=1):
        watch = _LimitWatch()
        model = make_model(job)
        model.callbacks = [watch]
        events = list(run_agent(model, world_of(job.bag), frozenset(job.machines)))
        if watch.reached:
            raise DailyLimit("Google's daily limit is reached. Start again tomorrow to continue.")
        run = RunRecord(
            bag=job.bag.id,
            machines=job.machines,
            night=job.night,
            fingerprint=fingerprint(job.bag),
            model=model_name,
            date=now(),
            code_version=version,
            prompt_version=prompts.PROMPT_VERSION,
            events=events,
        )
        with file.open("a", encoding="utf-8", newline="\n") as out:
            out.write(run.model_dump_json() + "\n")
            out.flush()
            os.fsync(out.fileno())
        last = events[-1]
        ending = f"error {last.kind} {last.status}" if isinstance(last, Error) else last.type
        say(
            f"{number}/{len(jobs)} night {job.night} {'+'.join(job.machines) or 'none'} "
            f"{job.bag.id}: {ending}"
        )
        in_a_row = in_a_row + 1 if isinstance(last, Error) else 0
        if isinstance(last, Error) and in_a_row == ERRORS_IN_A_ROW:
            raise TooManyErrors(
                f"{in_a_row} errors in a row, the last one was {last.kind} {last.status}."
            )


def record_all(
    jobs: Sequence[Job],
    make_model: MakeModel,
    file: Path,
    model_name: str,
    say: Callable[[str], None] = print,
) -> None:
    """Records the jobs, then repeats those that ended in an error, in at most three rounds."""
    for _ in range(3):
        jobs = remaining(jobs, load(file), model_name)
        if jobs:
            record_runs(jobs, make_model, file, model_name, say)


def confirmed(jobs: Sequence[Job], answers: TextIO) -> bool:
    calls = round(len(jobs) * CALLS_A_RUN)
    print(f"{len(jobs)} runs are planned. They need about {calls} calls to {MODEL},")
    print(f"which takes about {calls / CALLS_A_MINUTE:.0f} minutes.")
    print("Type yes to start: ", end="", flush=True)
    return answers.readline().strip().lower() == "yes"


def read_key(file: Path) -> str:
    for line in file.read_text(encoding="utf-8-sig").splitlines():
        name, _, value = line.partition("=")
        if name.strip().removeprefix("export ").strip() in ("GEMINI_API", "GEMINI_API_KEY"):
            return value.strip().strip("\"'")
    raise SystemExit("The file .env has no line that starts with GEMINI_API=")


def main() -> None:
    parser = argparse.ArgumentParser(description="Records the runs that are still missing.")
    parser.add_argument("--limit", type=int, help="record at most this many runs")
    options = parser.parse_args()
    jobs = remaining(plan(load_bags()), load(RUNS), MODEL)[: options.limit]
    if not jobs:
        print("Every run is recorded.")
        return
    if not confirmed(jobs, sys.stdin):
        print("Nothing was started.")
        return

    from langchain_google_genai import ChatGoogleGenerativeAI

    key = read_key(Path(__file__).parents[2] / ".env")
    pacer = Pacer(CALLS_A_MINUTE)

    def gemini(job: Job) -> BaseChatModel:
        return ChatGoogleGenerativeAI(
            model=MODEL, api_key=key, rate_limiter=pacer, **model_settings()
        )

    try:
        record_all(jobs, gemini, RUNS, MODEL)
    except (DailyLimit, TooManyErrors) as reason:
        raise SystemExit(str(reason)) from None
    except KeyboardInterrupt:
        raise SystemExit("Stopped. Every finished run is saved.") from None


if __name__ == "__main__":
    main()
