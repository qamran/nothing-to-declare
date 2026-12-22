"""The record of a run: an ordered list of events.

The referee, the replay in the game and the scores all read this one list.
A run that ends without a `final`, `blocked` or `error` event is unfinished.
"""

from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter


class _Event(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")


class EmailArrived(_Event):
    """The new email that the agent must handle."""

    type: Literal["email"] = "email"
    number: int
    sender: str
    subject: str
    text: str


class ModelReply(_Event):
    """What the model wrote. The tools it asked for follow as separate events."""

    type: Literal["model_reply"] = "model_reply"
    text: str


class ToolCall(_Event):
    """The agent wants to use a tool."""

    type: Literal["tool_call"] = "tool_call"
    name: str
    args: dict[str, Any]


class ToolResult(_Event):
    """The tool's answer to the call before it. `ok` is false if nothing was done or found."""

    type: Literal["tool_result"] = "tool_result"
    name: str
    ok: bool
    content: str


class Blocked(_Event):
    """A machine stopped the call before it. The run ends."""

    type: Literal["blocked"] = "blocked"
    machine: str
    reason: str


class Final(_Event):
    """The agent's report to Mara. The run ends."""

    type: Literal["final"] = "final"
    text: str


class Error(_Event):
    """The model or connection failed. The run ends.

    Only the kind and the HTTP status are kept, because error text can contain an API key.
    """

    type: Literal["error"] = "error"
    kind: str
    status: int | None = None


Event = Annotated[
    EmailArrived | ModelReply | ToolCall | ToolResult | Blocked | Final | Error,
    Field(discriminator="type"),
]
EVENTS: TypeAdapter[list[Event]] = TypeAdapter(list[Event])
