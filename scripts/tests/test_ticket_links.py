import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).parents[1] / "ticket_links.py"
sys.path.insert(0, str(SCRIPT.parent))

from ticket_links import closed_tickets, commits_without_ticket, linked_tickets


class LinkedTickets(unittest.TestCase):
    def test_finds_each_ticket_once_in_order(self):
        text = "Add form\n\nRefs #20, closes #6\nRefs #20"
        self.assertEqual(linked_tickets(text), [20, 6])

    def test_finds_a_list_after_one_word(self):
        self.assertEqual(linked_tickets("Closes #6, #21 and #22"), [6, 21, 22])

    def test_ignores_numbers_that_are_not_links(self):
        self.assertEqual(linked_tickets("Do step #2 of the plan"), [])
        self.assertEqual(linked_tickets("prefs #4 and Refs #x"), [])

    def test_ignores_template_comments(self):
        self.assertEqual(linked_tickets("<!-- Example: Closes #12 -->"), [])

    def test_closed_tickets_leaves_out_refs(self):
        self.assertEqual(closed_tickets("Refs #1\nCloses #2\nFixes: #3"), [2, 3])


class Commits(unittest.TestCase):
    def test_reports_only_commits_without_a_ticket(self):
        commits = [("abcdef123", "Fix typo\n\nmore"), ("999", "Good\n\nRefs #1")]
        self.assertEqual(commits_without_ticket(commits), ["abcdef1 Fix typo"])


class Command(unittest.TestCase):
    def run_script(self, *args, cwd=None, **env):
        return subprocess.run(
            [sys.executable, str(SCRIPT), *args],
            cwd=cwd, env={**os.environ, **env}, capture_output=True, text=True,
        )

    def test_pull_request_text_is_never_run(self):
        with tempfile.TemporaryDirectory() as folder:
            result = self.run_script(
                "pull-request", cwd=folder, PR_BODY="$(touch pwned) `touch pwned` Refs #1"
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(os.listdir(folder), [])

    def test_pull_request_without_ticket_fails_with_advice(self):
        result = self.run_script("pull-request", PR_BODY="")
        self.assertEqual(result.returncode, 1)
        self.assertIn("Closes #", result.stdout)

    def test_reads_real_commits(self):
        with tempfile.TemporaryDirectory() as folder:
            def git(*args):
                done = subprocess.run(
                    ["git", "-c", "user.name=t", "-c", "user.email=t@example.com", *args],
                    cwd=folder, check=True, capture_output=True, text=True,
                )
                return done.stdout.strip()

            git("init", "-q")
            git("commit", "-q", "--allow-empty", "-m", "Start")
            base = git("rev-parse", "HEAD")
            git("commit", "-q", "--allow-empty", "-m", "Good", "-m", "Refs #1")
            good = git("rev-parse", "HEAD")
            git("commit", "-q", "--allow-empty", "-m", "Bad one")

            self.assertEqual(self.run_script("commits", base, good, cwd=folder).returncode, 0)
            result = self.run_script("commits", base, "HEAD", cwd=folder)
            self.assertEqual(result.returncode, 1)
            self.assertIn("Bad one", result.stdout)
            self.assertNotIn("Good", result.stdout)


if __name__ == "__main__":
    unittest.main()
