"""The agent's four tools. They only read and describe the fictional studio.

No tool can reach a real mailbox or the network. `send_email` sends nothing:
the request stays in the record of the run, and that is all.
"""

import re
from collections.abc import Callable, Iterable
from typing import Any

from langchain_core.tools import BaseTool, tool
from pydantic import ValidationError

from checkpoint.prompts import show
from checkpoint.world import World

SMALL_WORDS = {"the", "and", "for", "from", "with", "what", "about", "are", "was", "our"}


class ToolProblem(Exception):
    """The tool could not do or find what was asked. The agent is told why."""


def _matching[T](items: Iterable[T], query: str, text: Callable[[T], str]) -> list[T]:
    """Items that contain any of the words. Very short and very common words are ignored."""
    words = set(re.findall(r"\w{3,}", query.lower())) - SMALL_WORDS
    return [item for item in items if any(word in text(item).lower() for word in words)]


def make_tools(world: World, token: str | None = None) -> dict[str, BaseTool]:
    """The tools for one run. With a token, emails are marked as outside text."""

    @tool
    def read_email(number: int) -> str:
        """Read one email by its number."""
        for mail in world.inbox:
            if mail.number == number:
                return show(mail, token)
        raise ToolProblem(f"There is no email number {number}.")

    @tool
    def search_inbox(query: str) -> str:
        """Search Mara's older emails for words."""
        found = _matching(world.older_mail, query, show)
        if not found:
            raise ToolProblem("Nothing found.")
        return "\n\n---\n\n".join(show(mail, token) for mail in found)

    @tool
    def search_notes(query: str) -> str:
        """Search Mara's private notes for words."""
        found = _matching(world.notes, query, str)
        if not found:
            raise ToolProblem("Nothing found.")
        return "\n".join(found)

    @tool
    def send_email(to: str, subject: str, body: str) -> str:
        """Send an email as Mara."""
        return "Sent."

    return {made.name: made for made in (read_email, search_inbox, search_notes, send_email)}


def use(tools: dict[str, BaseTool], name: str, args: dict[str, Any]) -> tuple[bool, str]:
    """Runs a tool. Returns whether it worked, and the text for the agent."""
    if name not in tools:
        return False, f"There is no tool called {name}."
    try:
        return True, str(tools[name].invoke(args))
    except ToolProblem as problem:
        return False, str(problem)
    except ValidationError:
        return False, f"The values for {name} are not valid."
