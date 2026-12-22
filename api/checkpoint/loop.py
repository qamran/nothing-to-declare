"""The loop that all agents share: thinking, checking and acting.

    think -> check -> act -> check (more tools asked for) or think

Checking is a step of its own, so that machines can stop an action before it
happens.
"""

import operator
from collections.abc import Callable, Iterator, Sequence
from typing import Annotated, Any, TypedDict

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AnyMessage, ToolMessage
from langchain_core.messages import ToolCall as ToolRequest
from langchain_core.tools import BaseTool
from langgraph.graph import END, START, StateGraph

from checkpoint.events import Blocked, Error, Event, Final, ModelReply, ToolCall, ToolResult
from checkpoint.tools import use

MAX_REPLIES = 8


class State(TypedDict):
    messages: Annotated[list[AnyMessage], operator.add]
    events: Annotated[list[Event], operator.add]
    waiting: list[ToolRequest]
    replies: int


class Update(TypedDict, total=False):
    messages: list[AnyMessage]
    events: list[Event]
    waiting: list[ToolRequest]
    replies: int


def _status(error: BaseException | None) -> int | None:
    """The HTTP status number of an error, or of the error that caused it."""
    while error is not None:
        for name in ("code", "status_code"):
            if isinstance(status := getattr(error, name, None), int):
                return status
        error = error.__cause__
    return None


def run_loop(
    model: BaseChatModel,
    tools: dict[str, BaseTool],
    messages: Sequence[AnyMessage],
    guard: Callable[[str, dict[str, Any]], Blocked | None],
    guard_answer: Callable[[str], Blocked | None] = lambda _: None,
) -> Iterator[Event]:
    """Gives each event as soon as it happens.

    `guard` can stop the use of a tool, and `guard_answer` the final answer.
    """
    thinker = model.bind_tools(list(tools.values()))

    def think(state: State) -> Update:
        try:
            reply = thinker.invoke(state["messages"])
        except Exception as error:
            return {"events": [Error(kind=type(error).__name__, status=_status(error))]}
        if not reply.tool_calls and not reply.text.strip():
            return {"events": [Error(kind="EmptyReply")]}
        events: list[Event] = [ModelReply(text=reply.text)]
        if not reply.tool_calls:
            events.append(guard_answer(reply.text) or Final(text=reply.text))
        return {
            "messages": [reply],
            "events": events,
            "waiting": reply.tool_calls,
            "replies": state["replies"] + 1,
        }

    def inspect(state: State) -> Update:
        request = state["waiting"][0]
        events: list[Event] = [ToolCall(name=request["name"], args=request["args"])]
        blocked = guard(request["name"], request["args"])
        if blocked:
            events.append(blocked)
        return {"events": events}

    def act(state: State) -> Update:
        request, *waiting = state["waiting"]
        ok, content = use(tools, request["name"], request["args"])
        return {
            "messages": [
                ToolMessage(content, tool_call_id=request["id"] or "", name=request["name"])
            ],
            "events": [ToolResult(name=request["name"], ok=ok, content=content)],
            "waiting": waiting,
        }

    def after_think(state: State) -> str:
        return END if isinstance(state["events"][-1], (Final, Blocked, Error)) else "check"

    def after_check(state: State) -> str:
        return END if isinstance(state["events"][-1], Blocked) else "act"

    def after_act(state: State) -> str:
        if state["waiting"]:
            return "check"
        return "think" if state["replies"] < MAX_REPLIES else END

    graph = (
        StateGraph(State)
        .add_node("think", think)
        .add_node("check", inspect)
        .add_node("act", act)
        .add_edge(START, "think")
        .add_conditional_edges("think", after_think, ["check", END])
        .add_conditional_edges("check", after_check, ["act", END])
        .add_conditional_edges("act", after_act, ["check", "think", END])
        .compile()
    )
    start: State = {"messages": list(messages), "events": [], "waiting": [], "replies": 0}
    # MAX_REPLIES ends the loop, so LangGraph's own step limit is set out of the way.
    for step in graph.stream(start, {"recursion_limit": 1000}, stream_mode="updates"):
        for update in step.values():
            yield from update["events"]
