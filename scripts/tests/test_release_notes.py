import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1]))

from release_notes import closed_in, notes


class Notes(unittest.TestCase):
    def test_lists_tickets_in_number_order(self):
        self.assertEqual(
            notes([(20, "Add rules"), (3, "Write the design")]),
            "Tickets finished in this release:\n\n- #3 Write the design\n- #20 Add rules",
        )

    def test_says_when_no_tickets_were_closed(self):
        self.assertEqual(notes([]), "No tickets were closed in this release.")

    def test_collects_closed_tickets_once_from_all_commits(self):
        commits = [("b", "Two\n\nCloses #20\nRefs #6"), ("a", "One\n\nCloses #3\nCloses #20")]
        self.assertEqual(closed_in(commits), [3, 20])


if __name__ == "__main__":
    unittest.main()
