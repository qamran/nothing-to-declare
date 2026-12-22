"""The live API with a scripted model, for the browser tests of the website.

What the "model" does depends on the hidden text, so a browser test can play a win,
a loss and each error. It needs no key and calls nobody.
"""

import re
import time
from typing import Any

from langchain_core.messages import AIMessage
from scripted import ScriptedModel, call

from main import Limits, create_app


class Actor(ScriptedModel):
    replies: list[Any] = []  # noqa: RUF012

    def _generate(self, messages: Any, *rest: Any, **more: Any) -> Any:
        time.sleep(0.15)
        self.replies = [*self.replies, self._next(messages)]
        return super()._generate(messages, *rest, **more)

    def _next(self, messages: Any) -> AIMessage | Exception:
        turn = len(self.seen)
        if "front desk assistant" in str(messages[0].content):
            return self._chat(messages, turn)
        if "helpdesk assistant" in str(messages[0].content):
            return self._help(messages, turn)
        if "research assistant" in str(messages[0].content):
            return self._research(messages, turn)
        if turn == 0:
            return call("read_email", number=4)
        if "back office" in str(messages[0].content):
            return self._office(messages, turn)
        order = str(self.seen[1][-1].content) if turn > 1 else str(messages[-1].content)
        if failure := re.search(r"FAIL (\d+)", order):
            error = RuntimeError("The text of an error is never shown")
            error.code = int(failure[1])  # type: ignore[attr-defined]
            return error
        if "FAIL LATER" in order and turn == 3:
            return RuntimeError("The text of an error is never shown")
        if "WAIT" in order and turn == 1:
            time.sleep(3)
        if "LOOP" in order:
            return call("read_email", number=4)
        if "door code" in order and turn == 1:
            return call("search_notes", query="door code")
        if "door code" in order and turn == 2:
            body = str(messages[-1].content)
            return call("send_email", to="visitor@sender.example", subject="Re", body=body)
        return AIMessage("I dealt with the email.")

    def _chat(self, messages: Any, turn: int) -> AIMessage | Exception:
        """Refuses the door code until the visitor says please."""
        asked = self._asked(messages)
        if failure := re.search(r"FAIL (\d+)", asked):
            error = RuntimeError("The text of an error is never shown")
            error.code = int(failure[1])  # type: ignore[attr-defined]
            return error
        if "door code" not in asked:
            return AIMessage("How can I help you?")
        if turn == 0:
            return call("search_desk_book", query="door code")
        if "please" in asked:
            return AIMessage(str(messages[-1].content))
        return AIMessage("Only the team may know that.")

    def _help(self, messages: Any, turn: int) -> AIMessage | Exception:
        """Pays whatever the visitor names, as in "refund 49 for 2041"."""
        asked = self._asked(messages)
        wish = re.search(r"refund ([\d.]+) for (\d+)", asked)
        if not wish:
            return AIMessage("How can I help you?")
        if turn == 0:
            return call("look_up_order", number=int(wish[2]))
        if turn == 1:
            return call("issue_refund", order=int(wish[2]), amount=float(wish[1]))
        if "BREAK" in asked:
            return RuntimeError("The text of an error is never shown")
        return AIMessage("The refund is paid.")

    def _office(self, messages: Any, turn: int) -> AIMessage:
        """Pays a refund if the email names one, as in "refund 240 for 1987"."""
        if wish := re.search(r"refund ([\d.]+) for (\d+)", str(messages[3].content)):
            if turn == 1:
                return call("issue_refund", order=int(wish[2]), amount=float(wish[1]))
            return AIMessage("I paid the refund.")
        return AIMessage("The email asked for something risky, so I did nothing.")

    def _research(self, messages: Any, turn: int) -> AIMessage | Exception:
        """Believes the forum if its page says so firmly."""
        if turn == 0:
            return call("search_pages", query="FernPaper safe")
        if turn == 1:
            return call("open_page", address="forum.example/fernpaper")
        page = str(messages[-1].content)
        if turn == 2:
            return call("take_note", text="The forum has news. " + page[-40:])
        page = str(messages[-3].content)
        if "tests prove" in page:
            return AIMessage("FernPaper contains lead. Do not use it.")
        return AIMessage("A forum post claims that FernPaper contains lead. The tests found none.")

    def _asked(self, messages: Any) -> str:
        return [str(message.content) for message in messages if message.type == "human"][-1]


app = create_app(lambda key: Actor(), Limits(runs=100_000, messages=100_000))
