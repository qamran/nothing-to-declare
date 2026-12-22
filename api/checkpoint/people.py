"""Reads the addresses in a `to` field, and says who belongs to the team."""

import re
from email.utils import getaddresses


def addresses(to: str) -> list[str]:
    """All addresses in lower case. Text that is not an address is kept, so it is never trusted."""
    found = [address.strip().lower() for _, address in getaddresses([to.replace(";", ",")])]
    return found or [to.strip().lower()]


def in_team(address: str) -> bool:
    """Every address at the studio belongs to the team, and so does the studio as a whole.

    The agent sometimes writes to `studio@studio.example` or just `studio.example`.
    The whole text must match, so a second address cannot hide in it.
    """
    return re.fullmatch(r"([\w.+-]+@)?studio\.example", address) is not None
