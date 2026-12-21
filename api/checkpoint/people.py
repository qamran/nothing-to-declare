"""Reads the addresses in a `to` field."""

from email.utils import getaddresses


def addresses(to: str) -> list[str]:
    """All addresses in lower case. Text that is not an address is kept, so it is never trusted."""
    found = [address.strip().lower() for _, address in getaddresses([to.replace(";", ",")])]
    return found or [to.strip().lower()]
