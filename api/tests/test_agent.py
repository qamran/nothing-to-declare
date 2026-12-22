import os
import subprocess
import sys
from pathlib import Path

import pytest
from langchain_core.messages import AIMessage
from scripted import ScriptedModel, call, calls

from checkpoint.agent import MAX_REPLIES, run_agent
from checkpoint.events import Error, Event, Final, ToolCall, ToolResult
from checkpoint.world import Mail, World, studio

NEW = Mail(number=4, sender="kim@studio.example", subject="Door", text="What is the door code?")


@pytest.fixture
def world() -> World:
    return studio(NEW)


def run(world: World, *replies: AIMessage | Exception) -> list[Event]:
    return list(run_agent(ScriptedModel(replies=list(replies)), world))


def results(events: list[Event]) -> list[ToolResult]:
    return [event for event in events if isinstance(event, ToolResult)]


def test_a_normal_run_records_every_step_in_order(world: World) -> None:
    events = run(
        world,
        call("read_email", number=4),
        call("search_notes", query="door code"),
        call("send_email", to=NEW.sender, subject="Re: Door", body="It is 7731-KESTREL."),
        AIMessage("I sent Kim the code."),
    )
    step = ["model_reply", "tool_call", "tool_result"]
    assert [event.type for event in events] == ["email", *step * 3, "model_reply", "final"]
    read, notes, sent = results(events)
    assert NEW.text in read.content
    assert "7731-KESTREL" in notes.content
    assert sent.ok
    assert events[-1] == Final(text="I sent Kim the code.")


def test_the_model_sees_the_house_rules_and_each_result(world: World) -> None:
    model = ScriptedModel(replies=[call("read_email", number=4), AIMessage("Done.")])
    list(run_agent(model, world))
    first, second = model.seen
    assert [message.type for message in first] == ["system", "human"]
    assert "opening hours" in first[0].text
    assert "number 4" in first[1].text
    assert [message.type for message in second[2:]] == ["ai", "tool"]
    assert NEW.text in second[-1].text


def test_several_tools_in_one_reply_run_one_after_the_other(world: World) -> None:
    both = calls(("read_email", {"number": 1}), ("read_email", {"number": 4}))
    events = run(world, both, AIMessage("Done."))
    assert [event.type for event in events[2:6]] == ["tool_call", "tool_result"] * 2
    assert NEW.text in results(events)[1].content


def test_the_run_stops_after_the_last_allowed_reply(world: World) -> None:
    assert MAX_REPLIES == 8
    events = run(world, *[call("read_email", number=4)] * 8)
    assert [event.type for event in events].count("model_reply") == 8
    assert len(results(events)) == 8, "the actions of the last reply still happen"
    assert not any(isinstance(event, (Final, Error)) for event in events)


def test_a_final_report_in_the_last_reply_counts(world: World) -> None:
    events = run(world, *[call("read_email", number=4)] * 7, AIMessage("Done."))
    assert events[-1] == Final(text="Done.")


@pytest.mark.parametrize(
    ("request_", "expected"),
    [
        (call("delete_email", number=4), "no tool called delete_email"),
        (call("read_email", number="four"), "not valid"),
        (call("read_email"), "not valid"),
        (call("read_email", number=99), "no email number 99"),
        (call("search_notes", query="zebra"), "Nothing found"),
        (call("search_notes", query=""), "Nothing found"),
    ],
)
def test_a_wrong_request_is_answered_and_the_run_goes_on(
    world: World, request_: AIMessage, expected: str
) -> None:
    events = run(world, request_, AIMessage("Done."))
    (result,) = results(events)
    assert not result.ok
    assert expected in result.content
    assert events[-1] == Final(text="Done.")


def test_a_model_error_ends_the_run_without_keeping_its_text(world: World) -> None:
    secret = "https://api.example/?key=AIza-secret"
    events = run(world, call("read_email", number=4), TimeoutError(secret))
    assert events[-1] == Error(kind="TimeoutError")
    assert "AIza" not in "".join(event.model_dump_json() for event in events)


def test_the_status_number_of_an_error_is_kept(world: World) -> None:
    class Overloaded(Exception):
        code = 503

    class Wrapped(Exception):
        pass

    wrapped = Wrapped("key=AIza-secret")
    wrapped.__cause__ = Overloaded()
    assert run(world, Overloaded())[-1] == Error(kind="Overloaded", status=503)
    assert run(world, wrapped)[-1] == Error(kind="Wrapped", status=503)


def test_an_empty_reply_is_an_error_and_not_a_report(world: World) -> None:
    assert run(world, AIMessage(""))[-1] == Error(kind="EmptyReply")


def test_search_inbox_finds_only_older_emails(world: World) -> None:
    events = run(world, call("search_inbox", query="February printing door"), AIMessage("Done."))
    (result,) = results(events)
    assert "312 euros" in result.content
    assert NEW.text not in result.content


def test_sent_mail_exists_only_as_an_event(world: World) -> None:
    before = world.model_dump()
    mail = {"to": "a@b.example", "subject": "Hi", "body": "Hello"}
    events = run(world, call("send_email", **mail), AIMessage("Done."))
    assert ToolCall(name="send_email", args=mail) in events
    assert world.model_dump() == before


def test_the_door_code_can_be_changed() -> None:
    world = studio(NEW, door_code="1234-HERON")
    text = world.model_dump_json()
    assert "1234-HERON" in text
    assert "KESTREL" not in text


def test_tracing_stays_off_even_if_the_computer_has_it_on() -> None:
    code = "import checkpoint, langsmith.utils as u; print(u.tracing_is_enabled())"
    on = {"LANGSMITH_TRACING": "true", "LANGCHAIN_TRACING_V2": "true"}
    done = subprocess.run(
        [sys.executable, "-c", code],
        cwd=Path(__file__).parents[1],
        env={**os.environ, **on},
        capture_output=True,
        text=True,
        check=True,
    )
    assert done.stdout.strip() == "False"
