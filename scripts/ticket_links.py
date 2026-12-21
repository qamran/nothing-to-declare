"""Checks that commits and pull requests name the ticket they belong to.

    python scripts/ticket_links.py commits <base> <head>
    python scripts/ticket_links.py pull-request      (reads the text from PR_BODY)

Exit code 1 means that a ticket number is missing.
"""

import os
import re
import subprocess
import sys

COMMENT = re.compile(r"<!--.*?(?:-->|\Z)", re.DOTALL)
LINK = re.compile(
    r"(?<![\w-])(refs|closes|fixes):?[ \t]+(#\d+(?:(?:,\s*(?:and\s+)?|\s+and\s+)#\d+)*)(?!\w)",
    re.IGNORECASE,
)


def _tickets(text: str, words: set[str]) -> list[int]:
    found: list[int] = []
    for word, numbers in LINK.findall(COMMENT.sub("", text)):
        if word.lower() in words:
            found += [int(number) for number in re.findall(r"\d+", numbers)]
    return list(dict.fromkeys(found))


def linked_tickets(text: str) -> list[int]:
    """Ticket numbers after Refs, Closes or Fixes, in order, without repeats."""
    return _tickets(text, {"refs", "closes", "fixes"})


def closed_tickets(text: str) -> list[int]:
    """Ticket numbers after Closes or Fixes only."""
    return _tickets(text, {"closes", "fixes"})


def commits_without_ticket(commits: list[tuple[str, str]]) -> list[str]:
    """Takes (id, message) pairs and describes each commit that names no ticket."""
    return [
        f"{commit[:7]} {message.strip().partition(chr(10))[0]}"
        for commit, message in commits
        if not linked_tickets(message)
    ]


def read_commits(base: str | None, head: str) -> list[tuple[str, str]]:
    """Commits that are in head but not in base. Merge commits are left out.

    Without a base, this is the whole history.
    """
    commit_range = f"{base}..{head}" if base else head
    log = subprocess.run(
        ["git", "log", "--no-merges", "-z", "--format=%H%n%B", commit_range, "--"],
        check=True, stdout=subprocess.PIPE, encoding="utf-8", errors="replace",
    ).stdout
    commits = []
    for entry in filter(None, log.split("\0")):
        commit, _, message = entry.partition("\n")
        commits.append((commit, message))
    return commits


def main(args: list[str]) -> int:
    match args:
        case ["commits", base, head]:
            problems = commits_without_ticket(read_commits(base, head))
            if problems:
                print("These commits do not name a ticket:")
                for problem in problems:
                    print(f"  - {problem}")
                print('Add a line such as "Refs #6" or "Closes #6" to each message.')
                return 1
            print("Every commit names a ticket.")
            return 0
        case ["pull-request"]:
            tickets = linked_tickets(os.environ.get("PR_BODY", ""))
            if not tickets:
                print("The pull request description does not name a ticket.")
                print('Add a line such as "Closes #6" or "Refs #6".')
                return 1
            print("Tickets:", ", ".join(f"#{ticket}" for ticket in tickets))
            return 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.stdout.reconfigure(errors="replace")
    sys.exit(main(sys.argv[1:]))
