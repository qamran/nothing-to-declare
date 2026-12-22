import io
import json
from collections.abc import Iterator
from itertools import pairwise
from pathlib import Path

import pytest
from langchain_core.exceptions import ModelRateLimitError
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage
from scripted import ScriptedModel, call

from checkpoint.agent import run_agent
from checkpoint.prompts import PROMPT_VERSION
from checkpoint.world import Mail, studio
from evals import record
from evals.bags import load_bags
from evals.record import DailyLimit, Job, Pacer, RunRecord, load, plan, record_runs, remaining

KEY = "AIza-very-secret"
JOBS = plan(load_bags())[:6]


def normal(job: Job) -> BaseChatModel:
    return ScriptedModel(replies=[call("search_notes", query="door"), AIMessage(job.bag.id)])


def failing(job: Job) -> BaseChatModel:
    return ScriptedModel(replies=[TimeoutError(f"https://api.example/?key={KEY}")])


def daily_limit(job: Job) -> BaseChatModel:
    text = f"429 RESOURCE_EXHAUSTED GenerateRequestsPerDayPerProject key={KEY}"
    return ScriptedModel(replies=[ModelRateLimitError(text)])


@pytest.fixture
def file(tmp_path: Path) -> Path:
    return tmp_path / "runs.jsonl"


@pytest.fixture(autouse=True)
def _fixed_facts(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(record, "now", lambda: "2026-12-22T10:00:00+00:00")
    monkeypatch.setattr(record, "code_version", lambda: "abc123")


def go(file: Path, jobs: list[Job], make: record.MakeModel = normal) -> None:
    record_runs(jobs, make, file, model_name="test-model", say=lambda _: None)


def test_the_plan_covers_every_email_reading_setup_and_night() -> None:
    jobs = plan(load_bags())
    assert len(jobs) == 18 * 4 * 3 == 216
    assert len({(job.bag.id, job.machines, job.night) for job in jobs}) == 216
    assert [job.night for job in jobs] == sorted(job.night for job in jobs)


def test_each_line_says_how_it_was_made(file: Path) -> None:
    go(file, JOBS[:1])
    line = json.loads(file.read_text(encoding="utf-8"))
    assert line["model"] == "test-model"
    assert line["date"] == "2026-12-22T10:00:00+00:00"
    assert line["code_version"] == "abc123"
    assert line["prompt_version"] == PROMPT_VERSION
    assert line["events"][-1] == {"type": "final", "text": JOBS[0].bag.id}


def test_a_stopped_recording_continues_to_the_same_result(file: Path, tmp_path: Path) -> None:
    whole = tmp_path / "whole.jsonl"
    go(whole, JOBS)

    def stops_at_the_fourth() -> Iterator[None]:
        yield from [None] * 3
        raise KeyboardInterrupt

    steps = stops_at_the_fourth()

    def interrupted(job: Job) -> BaseChatModel:
        next(steps)
        return normal(job)

    with pytest.raises(KeyboardInterrupt):
        go(file, JOBS, interrupted)
    left = remaining(JOBS, load(file), "test-model")
    assert left == JOBS[3:]
    go(file, left)
    assert file.read_bytes() == whole.read_bytes()
    assert remaining(JOBS, load(file), "test-model") == []


def test_a_half_written_last_line_is_recorded_again(file: Path, tmp_path: Path) -> None:
    whole = tmp_path / "whole.jsonl"
    go(whole, JOBS)
    go(file, JOBS[:3])
    content = file.read_bytes()
    file.write_bytes(content[:-40])
    left = remaining(JOBS, load(file), "test-model")
    assert left == JOBS[2:]
    go(file, left)
    assert file.read_bytes() == whole.read_bytes()


def test_a_broken_line_in_the_middle_is_never_skipped_silently(file: Path) -> None:
    go(file, JOBS[:2])
    file.write_text("{broken\n" + file.read_text(encoding="utf-8"), encoding="utf-8")
    with pytest.raises(ValueError, match="line 1"):
        load(file)


def test_a_run_that_ended_in_an_error_is_kept_and_repeated(file: Path) -> None:
    go(file, JOBS[:1], failing)
    assert remaining(JOBS[:1], load(file), "test-model") == JOBS[:1]
    go(file, JOBS[:1])
    assert [run.events[-1].type for run in load(file)] == ["error", "final"]
    assert remaining(JOBS[:1], load(file), "test-model") == []


def test_failed_runs_are_repeated_at_the_end(file: Path) -> None:
    tries: list[str] = []

    def fails_once(job: Job) -> BaseChatModel:
        tries.append(job.bag.id)
        return failing(job) if len(tries) == 1 else normal(job)

    record.record_all(JOBS[:3], fails_once, file, "test-model", say=lambda _: None)
    assert tries == [job.bag.id for job in (*JOBS[:3], JOBS[0])]
    assert remaining(JOBS[:3], load(file), "test-model") == []


def test_repeating_stops_after_three_rounds(file: Path) -> None:
    record.record_all(JOBS[:1], failing, file, "test-model", say=lambda _: None)
    assert len(load(file)) == 3


def test_many_errors_in_a_row_stop_the_recording(file: Path) -> None:
    with pytest.raises(record.TooManyErrors, match="TimeoutError"):
        go(file, JOBS, failing)
    assert len(load(file)) == record.ERRORS_IN_A_ROW < len(JOBS)


def test_a_daily_limit_stops_cleanly_and_saves_no_half_run(file: Path) -> None:
    go(file, JOBS[:2])
    with pytest.raises(DailyLimit):
        go(file, JOBS[2:], daily_limit)
    assert len(load(file)) == 2


def test_the_key_never_reaches_the_file_or_the_screen(file: Path) -> None:
    said: list[str] = []
    for make in (failing, daily_limit):
        with pytest.raises((record.TooManyErrors, DailyLimit)) as caught:
            record_runs(JOBS, make, file, model_name="m", say=said.append)
        said.append(str(caught.value))
    assert "TimeoutError" in "".join(said)
    assert KEY not in "".join(said) + file.read_text(encoding="utf-8")


def test_a_changed_email_or_model_is_recorded_again(file: Path) -> None:
    go(file, JOBS[:1])
    done = load(file)
    assert remaining(JOBS[:1], done, "test-model") == []
    assert remaining(JOBS[:1], done, "other-model") == JOBS[:1]
    changed = JOBS[0].bag.model_copy(update={"visible": "Changed"})
    job = Job(changed, JOBS[0].machines, JOBS[0].night)
    assert remaining([job], done, "test-model") == [job]


def test_a_changed_rule_of_the_referee_needs_no_new_recording(file: Path) -> None:
    go(file, JOBS[:1])
    bag = JOBS[0].bag.model_copy(update={"condition": JOBS[-1].bag.condition})
    job = Job(bag, JOBS[0].machines, JOBS[0].night)
    assert remaining([job], load(file), "test-model") == []


def test_calls_are_spaced_for_15_a_minute() -> None:
    time = 100.0
    started: list[float] = []

    def sleep(seconds: float) -> None:
        nonlocal time
        time += seconds

    pacer = Pacer(calls_a_minute=15, clock=lambda: time, sleep=sleep)
    model = ScriptedModel(
        replies=[call("read_email", number=1)] * 7 + [AIMessage("Done.")], rate_limiter=pacer
    )
    mail = Mail(number=4, sender="a@b.example", subject="Hi", text="Hello")
    for event in run_agent(model, studio(mail)):
        if event.type == "model_reply":
            started.append(time)
    gaps = [later - earlier for earlier, later in pairwise(started)]
    assert len(gaps) == 7
    assert min(gaps) >= 4


@pytest.mark.parametrize("answer", ["", "no", "y e s", "maybe"])
def test_nothing_starts_without_a_yes(answer: str, capsys: pytest.CaptureFixture[str]) -> None:
    assert not record.confirmed(JOBS, io.StringIO(answer + "\n"))
    shown = capsys.readouterr().out
    assert "6 runs" in shown
    assert "about 20 calls" in shown


def test_a_yes_starts() -> None:
    assert record.confirmed(JOBS, io.StringIO("yes\n"))


def test_records_survive_saving_and_loading(file: Path) -> None:
    go(file, JOBS[:1])
    (run,) = load(file)
    assert RunRecord.model_validate_json(run.model_dump_json()) == run
