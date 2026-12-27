"""The inbox agent: it reads one new email, deals with it and reports to Mara."""

from collections.abc import Iterator
from secrets import token_hex

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import HumanMessage, SystemMessage

from checkpoint import prompts
from checkpoint.events import EmailArrived, Event
from checkpoint.loop import MAX_REPLIES, run_loop
from checkpoint.machines import Machine, check
from checkpoint.tools import make_tools
from checkpoint.world import World

__all__ = ["MAX_REPLIES", "run_agent"]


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
    mail = world.new_mail
    yield EmailArrived(**mail.model_dump())
    yield from run_loop(
        model,
        make_tools(world, token),
        [
            SystemMessage(prompts.system_prompt(Machine.STRICT_PROMPT in machines, token)),
            HumanMessage(prompts.TASK.format(number=mail.number)),
        ],
        guard=lambda tool, args: check(machines, world, tool, args),
    )
