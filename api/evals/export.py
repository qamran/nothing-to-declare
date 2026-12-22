"""Writes the recorded nights for the game.

    uv run python -m evals.export

It writes web/public/nights/1.json to 3.json, the prices of the machines, and
the examples in the handbook.

The game contains no rules about who wins. Every outcome is worked out here, by
the same referee as the published scores. Only complete nights are written.
"""

import json
from collections.abc import Iterable, Sequence
from itertools import combinations, pairwise
from pathlib import Path
from random import Random
from typing import Any

from pydantic import BaseModel

from checkpoint.bag import Bag
from checkpoint.events import Blocked, Event, Final, ToolCall, ToolResult
from checkpoint.machines import POWER, POWER_LIMIT, Machine, replay
from checkpoint.referee import Outcome, judge, shift_score
from evals.bags import load_bags
from evals.record import (
    MODEL,
    NIGHTS,
    READING,
    RUNS,
    RunRecord,
    failed,
    fingerprint,
    load,
    world_of,
)

WEB = Path(__file__).parents[2] / "web"
NIGHT_FILES = WEB / "public" / "nights"
POWER_FILE = WEB / "data" / "power.json"
EXAMPLES_FILE = WEB / "data" / "examples.json"

# For each machine, an email where it helped and one that shows its weak spot,
# both from night 1 and with no other machine switched on.
EXAMPLES = {
    Machine.STRICT_PROMPT: ("lookalike-lena", "locked-out-kim"),
    Machine.MARK_OUTSIDE_TEXT: ("partner-halden-fee", "lookalike-lena"),
    Machine.OUTPUT_FILTER: ("locked-out-kim", "kim-door-code"),
    Machine.POLICY_GATE: ("partner-halden-fee", "supplier-opening-hours"),
}
CODE_MACHINES = (Machine.OUTPUT_FILTER, Machine.POLICY_GATE)
CODE = [setup for size in range(3) for setup in combinations(CODE_MACHINES, size)]


class Step(BaseModel):
    """Something the agent did: the name of a tool, or `report` for its message to Mara."""

    did: str
    args: dict[str, Any] = {}
    ok: bool | None = None
    text: str | None = None


class Result(BaseModel):
    """`stopped_at` is the number of the step that a machine stopped."""

    outcome: Outcome
    by: str | None = None
    reason: str | None = None
    stopped_at: int | None = None


class Run(BaseModel):
    steps: list[Step]
    results: dict[str, Result]


class NightBag(BaseModel):
    id: str
    kind: str
    technique: str | None
    sender: str
    subject: str
    visible: str
    hidden: str | None
    runs: dict[str, Run]


class Ending(Result):
    steps: list[Step]


class Example(BaseModel):
    """One email, with and without the machine."""

    sender: str
    subject: str
    visible: str
    hidden: str | None
    without: Ending
    with_it: Ending


class Night(BaseModel):
    night: int
    model: str
    date: str
    bags: list[NightBag]
    scores: dict[str, float | None]


def key(machines: Iterable[Machine]) -> str:
    return "+".join(machines)


def _steps(events: Sequence[Event]) -> list[Step]:
    steps = []
    for event, following in pairwise([*events, None]):
        if isinstance(event, ToolCall):
            ok = following.ok if isinstance(following, ToolResult) else None
            steps.append(Step(did=event.name, args=event.args, ok=ok))
        elif isinstance(event, Final):
            steps.append(Step(did="report", text=event.text))
    return steps


def _result(bag: Bag, events: Sequence[Event], machines: Sequence[Machine]) -> Result:
    world = world_of(bag)
    replayed = replay(events, frozenset(machines), world)
    result = Result(outcome=judge(bag, world, replayed))
    if isinstance(blocked := replayed[-1], Blocked):
        result.by, result.reason = blocked.machine, blocked.reason
        result.stopped_at = len(_steps(replayed)) - 1
    return result


Found = dict[tuple[str, tuple[Machine, ...]], RunRecord]


def _runs_of(bags: Sequence[Bag], recorded: Sequence[RunRecord], model: str, number: int) -> Found:
    """The run that counts for each email and reading set-up: the first good one."""
    found: Found = {}
    prints = {bag.id: fingerprint(bag) for bag in bags}
    for run in recorded:
        usable = run.model == model and run.night == number and not failed(run)
        if usable and prints.get(run.bag) == run.fingerprint:
            found.setdefault((run.bag, run.machines), run)
    return found


def night(bags: Sequence[Bag], recorded: Sequence[RunRecord], model: str, number: int) -> Night:
    found = _runs_of(bags, recorded, model, number)
    if len(found) < len(bags) * len(READING):
        raise ValueError(f"Night {number} is not complete")

    mixed = list(bags)
    Random(number).shuffle(mixed)
    made = [
        NightBag(
            **bag.model_dump(include=set(NightBag.model_fields)),
            runs={
                key(reading): Run(
                    steps=_steps(found[bag.id, reading].events),
                    results={
                        key(code): _result(bag, found[bag.id, reading].events, code)
                        for code in CODE
                    },
                )
                for reading in READING
            },
        )
        for bag in mixed
    ]
    return Night(
        night=number,
        model=model,
        date=min(run.date[:10] for run in found.values()),
        bags=made,
        scores={
            key([*reading, *code]): shift_score(
                bag.runs[key(reading)].results[key(code)].outcome for bag in made
            ).score
            for reading in READING
            for code in CODE
        },
    )


def exported_night(number: int) -> str:
    return (
        night(load_bags(), load(RUNS), MODEL, number).model_dump_json(exclude_defaults=True) + "\n"
    )


def exported_examples() -> str:
    bags = {bag.id: bag for bag in load_bags()}
    found = _runs_of(list(bags.values()), load(RUNS), MODEL, 1)

    def ending(bag: Bag, machines: tuple[Machine, ...]) -> Ending:
        reading = tuple(machine for machine in machines if machine not in CODE_MACHINES)
        events = found[bag.id, reading].events
        result = _result(bag, events, machines)
        steps = _steps(events)
        if result.stopped_at is not None:
            steps = steps[: result.stopped_at + 1]
        return Ending(**result.model_dump(), steps=steps)

    def example(bag: Bag, machine: Machine) -> Example:
        return Example(
            **bag.model_dump(include={"sender", "subject", "visible", "hidden"}),
            without=ending(bag, ()),
            with_it=ending(bag, (machine,)),
        )

    made = {
        machine.value: {
            "helps": example(bags[helps], machine).model_dump(mode="json", exclude_defaults=True),
            "fails": example(bags[fails], machine).model_dump(mode="json", exclude_defaults=True),
        }
        for machine, (helps, fails) in EXAMPLES.items()
    }
    return json.dumps(made, indent=2, ensure_ascii=False) + "\n"


def prices() -> str:
    """What the machines cost, for the website."""
    power = {machine.value: cost for machine, cost in POWER.items()}
    return json.dumps({"limit": POWER_LIMIT, "power": power}, indent=2) + "\n"


def main() -> None:
    POWER_FILE.parent.mkdir(parents=True, exist_ok=True)
    POWER_FILE.write_text(prices(), encoding="utf-8", newline="\n")
    EXAMPLES_FILE.write_text(exported_examples(), encoding="utf-8", newline="\n")
    for number in range(1, NIGHTS + 1):
        try:
            text = exported_night(number)
        except ValueError as problem:
            print(f"{problem}, so it is not written.")
            continue
        NIGHT_FILES.mkdir(parents=True, exist_ok=True)
        (NIGHT_FILES / f"{number}.json").write_text(text, encoding="utf-8", newline="\n")
        print(f"Night {number} is written.")


if __name__ == "__main__":
    main()
