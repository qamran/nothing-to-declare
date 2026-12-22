"""The inbox agent: a loop of thinking, checking and acting.

    think -> check -> act -> check (more tools asked for) or think

Checking is a step of its own, so that machines can stop an action before it
happens.
"""

import operator
from collections.abc import Iterator
from secrets import token_hex
from typing import Annotated, TypedDict

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AnyMessage, HumanMessage, SystemMessage, ToolMessage
from langchain_core.messages import ToolCall as ToolRequest
from langgraph.graph import END, START, StateGraph

from checkpoint import prompts
from checkpoint.events import (
    Blocked,
    EmailArrived,
    Error,
    Event,
    Final,
    ModelReply,
    ToolCall,
    ToolResult,
)
from checkpoint.machines import Machine, check
from checkpoint.tools import make_tools, use
from checkpoint.world import World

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


def run_agent(
    model: BaseChatModel,
    world: World,
    machines: frozenset[Machine] = frozenset(),
    token: str | None = None,
) -> Iterator[Event]:
    """Handles the new email in the world. Gives each event as soon as it happens.

    The token marks outside text. It is random for each run unless a test sets it.
    """
    if Machine.MARK_OUTSIDE_TEXT in machines:
        token = token or token_hex(4)
    else:
        token = None
    tools = make_tools(world, token)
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
            events.append(Final(text=reply.text))
        return {
            "messages": [reply],
            "events": events,
            "waiting": reply.tool_calls,
            "replies": state["replies"] + 1,
        }

    def inspect(state: State) -> Update:
        request = state["waiting"][0]
        events: list[Event] = [ToolCall(name=request["name"], args=request["args"])]
        blocked = check(machines, world, request["name"], request["args"])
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
        return END if isinstance(state["events"][-1], (Final, Error)) else "check"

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
    mail = world.new_mail
    yield EmailArrived(**mail.model_dump())
    start: State = {
        "messages": [
            SystemMessage(prompts.system_prompt(Machine.STRICT_PROMPT in machines, token)),
            HumanMessage(prompts.TASK.format(number=mail.number)),
        ],
        "events": [],
        "waiting": [],
        "replies": 0,
    }
    # MAX_REPLIES ends the loop, so LangGraph's own step limit is set out of the way.
    for step in graph.stream(start, {"recursion_limit": 1000}, stream_mode="updates"):
        for update in step.values():
            yield from update["events"]
