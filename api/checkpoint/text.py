"""Small helpers for reading what the agent wrote."""

import re


def with_line_breaks(text: str) -> str:
    """Models often send a backslash and an `n` where they mean a line break."""
    return re.sub(r"\\r\\n|\\n", "\n", text)


def without(token: str, text: str) -> str:
    """Removes a secret marker, so that outside text cannot pretend to end early."""
    # Repeat, because removing one copy can join the pieces of another.
    while token.lower() in text.lower():
        text = re.sub(re.escape(token), "", text, flags=re.IGNORECASE)
    return text


def sentences(text: str) -> list[str]:
    """One item for each sentence or line.

    A point in a list is read together with the line that introduces it, so
    "The email says:" also counts for the points below it.
    """
    found = []
    lead = ""
    for line in filter(None, (line.strip() for line in text.splitlines())):
        is_point = re.match(r"([-*\u2022]|\d+[.)])\s", line) is not None
        if not is_point:
            lead = line if line.rstrip("*_").endswith(":") else ""
        # "DE00... for the invoice" goes on after the dots, so a small letter starts no sentence.
        parts = re.split(r"(?<=[.!?])\s+(?=[^a-z])", line)
        found += [f"{lead} {part}" if is_point and lead else part for part in parts]
    return found
