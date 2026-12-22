"""Keeps tests offline. The option --disable-socket in pyproject.toml blocks the network."""

import os

for name in list(os.environ):
    if name.startswith(("GEMINI", "GOOGLE", "LANGSMITH", "LANGCHAIN")):
        del os.environ[name]
