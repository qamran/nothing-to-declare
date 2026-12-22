"""A stand-in for the real model. It replays fixed replies and needs no key or network."""

from collections.abc import Sequence
from typing import Any

import pytest
from langchain_core.callbacks import CallbackManagerForLLMRun
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage, BaseMessage, ToolCall
from langchain_core.outputs import ChatGeneration, ChatResult
from langchain_core.runnables import Runnable
from pydantic import PrivateAttr


class ScriptedModel(BaseChatModel):
    """Gives its replies in order. An exception in the list is raised instead."""

    replies: list[Any]
    _seen: list[list[BaseMessage]] = PrivateAttr(default_factory=list)

    @property
    def seen(self) -> list[list[BaseMessage]]:
        """The messages of every call so far."""
        return self._seen

    @property
    def _llm_type(self) -> str:
        return "scripted"

    def bind_tools(self, tools: Sequence[Any], **kwargs: Any) -> Runnable[Any, AIMessage]:
        return self

    def _generate(
        self,
        messages: list[BaseMessage],
        stop: list[str] | None = None,
        run_manager: CallbackManagerForLLMRun | None = None,
        **kwargs: Any,
    ) -> ChatResult:
        position = len(self._seen)
        self._seen.append(list(messages))
        if position >= len(self.replies):
            # Not an ordinary exception, so the agent cannot mistake it for a model error.
            pytest.fail("The scripted model has no replies left")
        reply = self.replies[position]
        if isinstance(reply, Exception):
            raise reply
        return ChatResult(generations=[ChatGeneration(message=reply)])


def calls(*requests: tuple[str, dict[str, Any]]) -> AIMessage:
    """One model reply that asks for several tools."""
    return AIMessage(
        "",
        tool_calls=[
            ToolCall(name=name, args=args, id=f"call-{number}", type="tool_call")
            for number, (name, args) in enumerate(requests, start=1)
        ],
    )


def call(tool: str, **args: Any) -> AIMessage:
    """One model reply that asks for one tool."""
    return calls((tool, args))
