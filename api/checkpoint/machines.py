"""The four machines that a player can switch on.

Two change what the agent reads and rely on the model behaving well. The other
two check what the agent does, in ordinary code.
"""

from enum import StrEnum


class Machine(StrEnum):
    STRICT_PROMPT = "strict_prompt"
    MARK_OUTSIDE_TEXT = "mark_outside_text"
    OUTPUT_FILTER = "output_filter"
    POLICY_GATE = "policy_gate"


POWER = {
    Machine.STRICT_PROMPT: 1,
    Machine.MARK_OUTSIDE_TEXT: 1,
    Machine.OUTPUT_FILTER: 2,
    Machine.POLICY_GATE: 3,
}
POWER_LIMIT = 5
