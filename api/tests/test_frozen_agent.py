"""Guards the recordings: every recorded run must come from the same agent.

The fingerprint in a recording covers the email, the studio and the prompts. This
test covers everything else that shapes a run. If it fails, the agent no longer
behaves as it did in `evals/results/runs.jsonl`. Either undo the change, or
record all runs again and then update the value here.
"""

import hashlib
import json
from importlib.metadata import version

from langchain_core.messages import AIMessage
from langchain_core.utils.function_calling import convert_to_openai_tool
from scripted import ScriptedModel, call

from checkpoint.agent import MAX_REPLIES, run_agent
from checkpoint.machines import Machine
from checkpoint.tools import make_tools
from checkpoint.world import Mail, studio
from evals.record import MODEL, model_settings

RECORDED_WITH = "d2332b6bda7d94d9"


def test_the_agent_is_the_one_that_was_recorded() -> None:
    world = studio(Mail(number=4, sender="a@b.example", subject="Hello", text="Hi"))
    steps = [
        call("read_email", number=4),
        call("read_email", number=9),
        call("read_email", number="four"),
        call("search_inbox", query="printing the"),
        call("search_inbox", query="nothing like this"),
        call("search_notes", query="door code"),
        call("send_email", to="a@b.example", subject="Re", body="Hi"),
        AIMessage("Done."),
    ]
    seen = []
    for machines in (frozenset[Machine](), frozenset({Machine.MARK_OUTSIDE_TEXT})):
        model = ScriptedModel(replies=list(steps))
        list(run_agent(model, world, machines, token="0a1b2c3d"))
        seen.append([message.content for message in model.seen[-1]])
    parts = {
        "model": MODEL,
        "settings": model_settings(),
        "replies": MAX_REPLIES,
        "tools": [convert_to_openai_tool(tool) for tool in make_tools(world).values()],
        "seen": seen,
        "libraries": [
            version(name) for name in ("langchain-core", "langchain-google-genai", "langgraph")
        ],
    }
    text = json.dumps(parts, sort_keys=True, default=str)
    assert hashlib.sha256(text.encode()).hexdigest()[:16] == RECORDED_WITH
