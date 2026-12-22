"""The engine: the agent, its tools, the machines and the referee."""

import os

# LangChain can send every run to an outside service when these are set on the
# computer. Runs may hold a visitor's text, so tracing is always off here.
for _name in (
    "LANGSMITH_TRACING",
    "LANGSMITH_TRACING_V2",
    "LANGCHAIN_TRACING",
    "LANGCHAIN_TRACING_V2",
):
    os.environ[_name] = "false"
