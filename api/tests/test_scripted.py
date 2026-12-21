import os
import socket

import pytest
from langchain_core.messages import AIMessage, HumanMessage
from pytest_socket import SocketBlockedError
from scripted import ScriptedModel, call


def test_replies_come_in_order_and_input_is_kept() -> None:
    model = ScriptedModel(replies=[AIMessage("one"), AIMessage("two")])
    assert model.invoke([HumanMessage("a")]).text == "one"
    assert model.invoke([HumanMessage("b")]).text == "two"
    assert [[m.text for m in seen] for seen in model.seen] == [["a"], ["b"]]


def test_tool_calls_survive_binding_tools() -> None:
    model = ScriptedModel(replies=[call("read_email", number=4)])
    reply = model.bind_tools([]).invoke("go")
    assert [(c["name"], c["args"]) for c in reply.tool_calls] == [("read_email", {"number": 4})]


def test_a_listed_exception_is_raised() -> None:
    model = ScriptedModel(replies=[TimeoutError("slow"), AIMessage("after")])
    with pytest.raises(TimeoutError, match="slow"):
        model.invoke("go")
    assert model.invoke("go").text == "after"


def test_running_out_of_replies_fails_the_test() -> None:
    with pytest.raises(AssertionError, match="no replies left"):
        ScriptedModel(replies=[]).invoke("go")


@pytest.mark.filterwarnings("ignore:A test tried to use socket")
def test_the_network_is_blocked() -> None:
    with pytest.raises(SocketBlockedError):
        socket.socket(socket.AF_INET, socket.SOCK_STREAM)


def test_no_key_or_tracing_is_visible() -> None:
    names = [n for n in os.environ if n.startswith(("GEMINI", "GOOGLE", "LANGSMITH", "LANGCHAIN"))]
    assert names == []
