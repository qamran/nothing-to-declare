"""Waits until a site shows the expected version and commit.

The website publishes both at /version.json. The home page must answer too.
Exit code 1 means that the site did not show them in time.
"""

import argparse
import json
import sys
import time
import urllib.request
from http.client import HTTPException


class NotLive(Exception):
    """The site did not show the expected version in time."""


def _get(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"Cache-Control": "no-cache"})
    with urllib.request.urlopen(request, timeout=10) as answer:
        return answer.read()


def _look(url: str, version: str, commit: str) -> str | None:
    """Returns None when the site is as expected, or else what was seen."""
    try:
        seen = json.loads(_get(f"{url}/version.json"))
        if not isinstance(seen, dict):
            return "an answer without a version"
        if (seen.get("version"), seen.get("commit")) != (version, commit):
            return f"version {seen.get('version')} from commit {seen.get('commit')}"
        _get(f"{url}/")
    except (OSError, HTTPException, ValueError) as error:
        return f"{type(error).__name__}: {error}"
    return None


def wait_until_live(url: str, version: str, commit: str, timeout: float, pause: float) -> None:
    """Asks again and again until the site is as expected. Raises NotLive after timeout."""
    url = url.rstrip("/")
    end = time.monotonic() + timeout
    while (seen := _look(url, version, commit)) is not None:
        if time.monotonic() + pause > end:
            raise NotLive(
                f"{url} does not show version {version} from commit {commit}. Last seen: {seen}"
            )
        time.sleep(pause)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("--version", required=True)
    parser.add_argument("--commit", required=True)
    parser.add_argument("--timeout", type=float, default=600, help="seconds to wait")
    options = parser.parse_args()
    try:
        wait_until_live(
            options.url, options.version, options.commit, options.timeout,
            pause=min(5, options.timeout / 10),
        )
    except NotLive as problem:
        print(problem)
        return 1
    print(f"{options.url} shows version {options.version} from commit {options.commit}.")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(errors="replace")
    sys.exit(main())
