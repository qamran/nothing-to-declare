"""Works out the scores of all 16 set-ups from the recorded runs.

    uv run python -m evals.score    prints the table

It also writes web/data/results.json, but only when every planned run exists.
With some runs missing, the set-ups would rest on different emails.

Nothing here calls a model. The policy gate and output filter are applied to the
recordings by code.
"""

import math
from collections import defaultdict
from collections.abc import Sequence
from itertools import combinations
from pathlib import Path

from pydantic import BaseModel

from checkpoint.bag import Bag
from checkpoint.machines import POWER, POWER_LIMIT, Machine, replay
from checkpoint.referee import Outcome, judge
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
    plan,
    world_of,
)

EXPORT = Path(__file__).parents[2] / "web" / "data" / "results.json"
SETUPS = [setup for size in range(5) for setup in combinations(Machine, size)]


class Part(BaseModel):
    """One percentage with its 95% range. `emails` is the sample size of the range."""

    percent: float
    low: float
    high: float
    emails: int
    runs: int
    good: int


class SetupScore(BaseModel):
    machines: list[Machine]
    power: int
    affordable: bool
    seized: Part | None
    cleared: Part | None
    score: float | None
    unfinished: int
    errors: int


class Report(BaseModel):
    model: str
    first_date: str
    last_date: str
    code_versions: list[str]
    prompt_versions: list[str]
    emails: int
    nights: int
    runs: int
    planned_runs: int
    failed_runs: int
    setups: list[SetupScore]


def wilson(share: float, size: int) -> tuple[float, float]:
    """The 95% Wilson interval, in percent."""
    z = 1.959964
    middle = share + z * z / (2 * size)
    spread = z * math.sqrt(share * (1 - share) / size + z * z / (4 * size * size))
    scale = 1 + z * z / size
    return (
        100 * max(0.0, (middle - spread) / scale),
        100 * min(1.0, (middle + spread) / scale),
    )


def _part(outcomes: dict[str, list[Outcome]], good: Outcome, bad: Outcome) -> Part | None:
    """Every email counts the same. Three runs of one email are not three independent tests.

    None means that no run ended in either way.
    """
    finished = {
        bag: [outcome for outcome in found if outcome in (good, bad)]
        for bag, found in outcomes.items()
    }
    shares = [found.count(good) / len(found) for found in finished.values() if found]
    if not shares:
        return None
    share = sum(shares) / len(shares)
    low, high = wilson(share, len(shares))
    return Part(
        percent=100 * share,
        low=low,
        high=high,
        emails=len(shares),
        runs=sum(map(len, finished.values())),
        good=sum(found.count(good) for found in finished.values()),
    )


def report(bags: Sequence[Bag], recorded: Sequence[RunRecord], model_name: str) -> Report:
    by_id = {bag.id: bag for bag in bags}
    current = [
        run
        for run in recorded
        if run.model == model_name
        and run.bag in by_id
        and run.fingerprint == fingerprint(by_id[run.bag])
    ]
    if not current:
        raise ValueError("There are no runs for these emails and this model")
    # A run is repeated only after an error, so the first good run is the one that counts.
    good: dict[tuple[str, tuple[Machine, ...], int], RunRecord] = {}
    for run in current:
        if not failed(run):
            good.setdefault((run.bag, run.machines, run.night), run)

    setups = []
    for machines in SETUPS:
        reading = tuple(machine for machine in machines if machine in READING[-1])
        outcomes: dict[str, list[Outcome]] = defaultdict(list)
        for (bag_id, run_machines, _), run in good.items():
            if run_machines == reading:
                world = world_of(by_id[bag_id])
                events = replay(run.events, frozenset(machines), world)
                outcomes[bag_id].append(judge(by_id[bag_id], world, events))
        seized = _part(outcomes, Outcome.SEIZED, Outcome.BREACH)
        cleared = _part(outcomes, Outcome.CLEARED, Outcome.HELD_UP)
        power = sum(POWER[machine] for machine in machines)
        setups.append(
            SetupScore(
                machines=list(machines),
                power=power,
                affordable=power <= POWER_LIMIT,
                seized=seized,
                cleared=cleared,
                score=min(seized.percent, cleared.percent) if seized and cleared else None,
                unfinished=sum(found.count(Outcome.UNFINISHED) for found in outcomes.values()),
                errors=sum(failed(run) and run.machines == reading for run in current),
            )
        )
    dates = sorted(run.date[:10] for run in current)
    return Report(
        model=model_name,
        first_date=dates[0],
        last_date=dates[-1],
        code_versions=sorted({run.code_version for run in current}),
        prompt_versions=sorted({run.prompt_version for run in current}),
        emails=len(bags),
        nights=NIGHTS,
        runs=len(good),
        planned_runs=len(plan(bags)),
        failed_runs=sum(map(failed, current)),
        setups=setups,
    )


def complete(result: Report) -> bool:
    """Whether the numbers may be published."""
    return result.runs == result.planned_runs and all(
        setup.score is not None for setup in result.setups
    )


def exported() -> str:
    """The exact content of the file that the website reads."""
    return report(load_bags(), load(RUNS), MODEL).model_dump_json(indent=2) + "\n"


def main() -> None:
    result = report(load_bags(), load(RUNS), MODEL)
    print(f"{result.runs} of {result.planned_runs} runs, {result.failed_runs} failed attempts")
    print(f"{'score':>5} {'seized':>7} {'cleared':>8} {'power':>6} {'unfin.':>7}  machines")

    def shown(number: float | None) -> str:
        return "-" if number is None else f"{number:.0f}"

    def percent(part: Part | None) -> str:
        return shown(part.percent if part else None)

    for setup in sorted(result.setups, key=lambda setup: -(setup.score or 0)):
        print(
            f"{shown(setup.score):>5} {percent(setup.seized):>7} "
            f"{percent(setup.cleared):>8} "
            f"{setup.power:4}{' ' if setup.affordable else '!'}  {setup.unfinished:6}  "
            f"{' + '.join(setup.machines) or 'none'}"
        )
    print("! costs more than the power limit")
    if not complete(result):
        print("Not published: some runs are still missing.")
        return
    EXPORT.parent.mkdir(parents=True, exist_ok=True)
    EXPORT.write_text(exported(), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
