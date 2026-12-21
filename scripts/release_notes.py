"""Prints release notes: the tickets that were closed since the last version tag.

    python scripts/release_notes.py <commit>

Ticket titles come from GitHub, through the gh command.
"""

import subprocess
import sys

from ticket_links import closed_tickets, read_commits


def closed_in(commits: list[tuple[str, str]]) -> list[int]:
    """The tickets that these commits close, in number order."""
    return sorted({ticket for _, message in commits for ticket in closed_tickets(message)})


def notes(tickets: list[tuple[int, str]]) -> str:
    if not tickets:
        return "No tickets were closed in this release."
    lines = [f"- #{number} {title}" for number, title in sorted(tickets)]
    return "\n".join(["Tickets finished in this release:", "", *lines])


def _output(*command: str) -> str:
    return subprocess.run(
        command, check=True, stdout=subprocess.PIPE, encoding="utf-8"
    ).stdout.strip()


def _title(ticket: int) -> str:
    return _output("gh", "issue", "view", str(ticket), "--json", "title", "--jq", ".title")


def main(commit: str) -> None:
    tags = _output("git", "tag", "--merged", commit, "--sort=-version:refname", "--list", "v*")
    last_tag = tags.splitlines()[0] if tags else None
    commits = read_commits(last_tag, commit)
    print(notes([(ticket, _title(ticket)) for ticket in closed_in(commits)]))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.stdout.reconfigure(encoding="utf-8")
    main(sys.argv[1])
