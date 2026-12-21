import json
import subprocess
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

SCRIPT = Path(__file__).parents[1] / "check_live.py"
sys.path.insert(0, str(SCRIPT.parent))

from check_live import NotLive, wait_until_live

OLD = (200, json.dumps({"version": "0.0.9", "commit": "old-commit"}))
NEW = (200, json.dumps({"version": "0.1.0", "commit": "new-commit"}))


class Site:
    """A local website that gives each answer once, then repeats the last one."""

    def __init__(self, versions, homes=((200, "home"),)):
        answers = {"/version.json": list(versions), "/": list(homes)}

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                left = answers[self.path]
                status, body = left.pop(0) if len(left) > 1 else left[0]
                self.send_response(status)
                self.end_headers()
                self.wfile.write(body.encode())

            def log_message(self, *args):
                pass

        self.server = HTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}"

    def __enter__(self):
        threading.Thread(target=self.server.serve_forever, args=(0.01,), daemon=True).start()
        return self.url

    def __exit__(self, *args):
        self.server.shutdown()
        self.server.server_close()


def wait(url, timeout=5):
    wait_until_live(url, "0.1.0", "new-commit", timeout=timeout, pause=0.01)


class WaitUntilLive(unittest.TestCase):
    def test_accepts_the_new_version_at_once(self):
        with Site([NEW]) as url:
            wait(url)

    def test_waits_while_the_old_version_is_live(self):
        with Site([OLD, OLD, NEW]) as url:
            wait(url)

    def test_names_both_versions_when_the_old_one_stays(self):
        with Site([OLD]) as url, self.assertRaises(NotLive) as caught:
            wait(url, timeout=0.1)
        for text in ("0.1.0", "new-commit", "0.0.9", "old-commit"):
            self.assertIn(text, str(caught.exception))

    def test_the_right_version_from_another_commit_is_not_enough(self):
        other = (200, json.dumps({"version": "0.1.0", "commit": "old-commit"}))
        with Site([other]) as url, self.assertRaises(NotLive):
            wait(url, timeout=0.1)

    def test_recovers_from_an_error_page(self):
        with Site([(500, "broken"), NEW]) as url:
            wait(url)

    def test_reports_an_answer_that_is_not_json(self):
        with Site([(200, "<html>")]) as url, self.assertRaises(NotLive) as caught:
            wait(url, timeout=0.1)
        self.assertIn("0.1.0", str(caught.exception))

    def test_reports_json_of_the_wrong_shape(self):
        with Site([(200, "[]")]) as url, self.assertRaises(NotLive):
            wait(url, timeout=0.1)

    def test_a_broken_home_page_is_not_live(self):
        with Site([NEW], homes=[(500, "broken")]) as url, self.assertRaises(NotLive) as caught:
            wait(url, timeout=0.1)
        self.assertIn("500", str(caught.exception))


class Command(unittest.TestCase):
    def run_script(self, url):
        return subprocess.run(
            [sys.executable, str(SCRIPT), url, "--version", "0.1.0",
             "--commit", "new-commit", "--timeout", "0.1"],
            capture_output=True, text=True,
        )

    def test_exit_code_tells_whether_the_site_is_live(self):
        with Site([NEW]) as url:
            self.assertEqual(self.run_script(url + "/").returncode, 0)
        with Site([OLD]) as url:
            result = self.run_script(url)
        self.assertEqual(result.returncode, 1)
        self.assertIn("0.0.9", result.stdout)


if __name__ == "__main__":
    unittest.main()
