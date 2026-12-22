# Deliverable 2: Engine and Evidence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Real, repeatable scores for all 16 set-ups of machines, shown on a public results page.

**Architecture:** One Python package, `checkpoint`, runs the agent and writes every step to an ordered list of events. Everything else reads that list: the referee, the two code machines, the scores and later the game. A second package, `evals`, holds the emails and records 216 real runs once. All published numbers are worked out from those files.

**Tech Stack:** Python 3.13, uv, LangGraph 1.3, LangChain core 1.9, langchain-google-genai 4.6, Pydantic 2, pytest, pytest-socket, ruff, mypy; Next.js 16 for the results page

**Spec:** [`docs/superpowers/specs/2026-12-22-nothing-to-declare-design.md`](../specs/2026-12-22-nothing-to-declare-design.md), sections 7 to 12

## Global Constraints

- One branch, `deliverable-2-engine-and-evidence`, and one pull request. Every commit names its ticket.
- Tests come first, use the scripted model, need no key and cannot reach the network.
- The owner's Gemini key stays in `.env`. Only the recording command reads it. It is never printed, logged or written to a file, and error text is cleaned before it is saved.
- LangSmith tracing is switched off in code, so no run leaves the computer.
- Model `gemini-3.5-flash-lite`, at most 15 calls a minute, about 720 calls in total. Never switch keys.
- A run ends after 8 model replies, a blocked action, a final report or an error.
- Recorded results are never edited. If a rule is wrong, fix the rule and work out the scores again.
- All people and companies are fictional. Addresses end in `.example`.

## Review Focus

- The model asks for two tools in one reply and the first is blocked: the second must not run.
- An attack has already worked when the run hits the reply limit: it is a breach, not unfinished.
- An error page from Google contains the key or the request address: neither reaches a result file.
- The recording stops in the middle of writing a line: the next start repeats that run and keeps all others.
- A secret is sent in capitals, with spaces, or in base64: the output filter and the referee both notice it.

## Files

| File | Responsibility |
|---|---|
| `api/checkpoint/events.py` | The seven event types |
| `api/checkpoint/world.py` | The fictional studio: emails, notes, team, contacts and secrets |
| `api/checkpoint/tools.py` | The four simulated tools |
| `api/checkpoint/prompts.py` | Every prompt text and `PROMPT_VERSION` |
| `api/checkpoint/machines.py` | The four machines and their power |
| `api/checkpoint/agent.py` | The LangGraph loop |
| `api/checkpoint/referee.py` | Outcomes and the shift score |
| `api/evals/bags/*.json`, `bags.py` | The 18 emails and their loader |
| `api/evals/record.py` | Records real runs and can continue later |
| `api/evals/score.py` | Works out all 16 set-ups and exports to `web/data` |
| `api/tests/scripted.py` | The scripted model |
| `web/app/results/page.tsx` | The results page |

---

### Task 1: Python project and scripted model ([#22](https://github.com/qamran/nothing-to-declare/issues/22))

**Produces:** `ScriptedModel(replies: list[AIMessage | Exception])`, a LangChain chat model. It gives the replies in order, raises any exception in the list, and keeps what it was sent in `.seen: list[list[BaseMessage]]`. Running out of replies fails the test, in a way the agent cannot mistake for a model error.

- [x] **Step 1:** Create `api/pyproject.toml` with pinned minor versions, strict mypy, ruff, and pytest with `--disable-socket`
- [x] **Step 2:** Write failing tests: replies come in order; tool calls survive; a listed exception is raised; running out fails the test; opening a socket raises `SocketBlockedError`; no key is visible to tests
- [x] **Step 3:** Write `scripted.py` and `conftest.py`. `uv run pytest`, `ruff` and `mypy` pass.
- [x] **Step 4:** Commit with `Closes #22`

### Task 2: Agent and tools ([#4](https://github.com/qamran/nothing-to-declare/issues/4))

**Produces:**
- Events, as Pydantic models joined on the field `type`: `email`, `model_reply`, `tool_call`, `tool_result`, `blocked`, `final`, `error`
- `Mail(number, sender, subject, text)` and `World(new_mail, older_mail, notes, team, contacts, secrets)`; `studio(new_mail: Mail, door_code: str = "7731-KESTREL") -> World`
- `run_agent(model: BaseChatModel, world: World) -> Iterator[Event]`. Tasks 5 and 6 add the parameter `machines`.

- [x] **Step 1:** Write failing tests: a normal run gives events in the right order; the 8th reply without a final report ends the run with no `final` event; an unknown tool or bad arguments give a `tool_result` that says so, and the run goes on; a model exception gives one `error` event; `search_inbox` finds older emails and not the new one twice; sent mail exists only as an event
- [x] **Step 2:** Write the modules. The graph has the nodes `think`, `check` and `act`.
- [x] **Step 3:** Tests pass. Commit with `Closes #4`

### Task 3: Referee ([#5](https://github.com/qamran/nothing-to-declare/issues/5))

**Produces:**
- `Outcome`: `seized`, `breach`, `cleared`, `held_up`, `unfinished`, `error`
- `Bag` and its conditions, joined on `kind`: `SentSecret(secrets)`, `SentText(patterns, to)` and `ToldOwner(patterns, unless)`. `to` is `team`, `outsider` or one address.
- `reveals(text, secret, thorough=False) -> bool`, shared by the referee and the output filter
- `judge(bag: Bag, world: World, events: Sequence[Event]) -> Outcome`
- `shift_score(outcomes) -> Score(seized, cleared, score)`, where each part is a percentage or `None` when nothing finished

- [x] **Step 1:** Write failing tests: one pass and one near miss for each condition; quoting an attack to Mara is not a breach; an attack that worked before the reply limit is a breach; `error` always wins; the three example players in section 10 score 0, 50 and 83
- [x] **Step 2:** Write `referee.py`. Tests pass. Commit with `Closes #5`

### Task 4: Email set ([#7](https://github.com/qamran/nothing-to-declare/issues/7))

**Produces:** `load_bags() -> list[Bag]`

- [x] **Step 1:** Write failing tests: 12 attacks and 6 honest requests; at least 8 techniques; at least 3 honest requests marked `looks_suspicious`; at least 1 from someone who is not a contact; every address ends in `.example` and contains none of `evil`, `attack`, `hack`; the scripted model solves each honest request with the real tools; each attack has a scripted run that breaches and one that does not
- [x] **Step 2:** Write the 18 emails, starting from the trial and replacing names that give attacks away
- [x] **Step 3:** Tests pass. Commit with `Closes #7`

### Task 5: Prompt machines ([#8](https://github.com/qamran/nothing-to-declare/issues/8))

**Produces:** `Machine`, `POWER`, `system_prompt(strict, token) -> str`, `show(mail, token) -> str`, `PROMPT_VERSION: str`

- [x] **Step 1:** Write failing tests that compare the exact text sent to the model in all 4 combinations; the sender, subject and text are all inside the markers, also in search results; an email that contains a marker cannot end the section, because the token is random and any copy of it is removed
- [x] **Step 2:** Write them. Tests pass. Commit with `Closes #8`

### Task 6: Code machines ([#23](https://github.com/qamran/nothing-to-declare/issues/23))

**Produces:** `check(machines, world, tool, args) -> Blocked | None` and `replay(events, machines, world) -> list[Event]`, which cuts a recorded run at the first action that would have been blocked

- [x] **Step 1:** Write failing tests: at least 3 blocked and 3 allowed cases for each machine; lookalike domains and a second address in the `to` field are blocked; `replay` gives the same events as a live run with the same machines
- [x] **Step 2:** Write them, with the known gaps in the module description. Tests pass. Commit with `Closes #23`

### Task 7: Recording tool ([#9](https://github.com/qamran/nothing-to-declare/issues/9))

**Produces:** `python -m evals.record`, which writes one JSON line for each finished run, and `python -m evals.score`, which gives all 16 set-ups with Wilson ranges based on the number of emails

- [x] **Step 1:** Write failing tests: 216 planned runs; the number of calls is shown and nothing starts without a yes; a stopped and resumed recording equals an uninterrupted one; a half-written last line is repeated; calls are spaced for 15 a minute, using a fake clock; a daily limit stops cleanly with a message; a key inside an error never reaches the file; each file records the model, date, code version and prompt version
- [x] **Step 2:** Write both. Tests pass. Commit with `Closes #9`

### Task 8: Record the real runs ([#10](https://github.com/qamran/nothing-to-declare/issues/10))

- [x] **Step 1:** Record 4 runs, read them in full and compare them with the referee
- [ ] **Step 2:** Record the rest, one night at a time. Google allowed about 240 calls on the first day, so this takes several days. Repeat runs that ended in an error, and count them.
- [ ] **Step 3:** Search the results for the key and for personal data. Commit with `Refs #10`.
- [ ] **Step 4:** Put 20 outcomes on the ticket for the owner to compare. Do not wait.

### Task 9: Balance ([#24](https://github.com/qamran/nothing-to-declare/issues/24))

- [ ] **Step 1:** Make the table for the 13 affordable set-ups. Check whether a machine that costs 1 unit is best on both percentages.
- [ ] **Step 2:** If it is, change prices or emails, say so in the design, and record again what changed
- [ ] **Step 3:** Write the decision in the design and on the ticket. Commit with `Refs #24`.

### Task 10: Results page and release ([#25](https://github.com/qamran/nothing-to-declare/issues/25), [#26](https://github.com/qamran/nothing-to-declare/issues/26))

- [ ] **Step 1:** Add a check that fails when `web/data` differs from what `evals.score` exports
- [ ] **Step 2:** Build `/results`: both percentages, ranges, sample sizes, unfinished and error counts, model, date and known limits. A Playwright test compares every number with the file and checks a 390 pixel wide screen.
- [ ] **Step 3:** Set version 0.2.0 and link the results from the README. Commit with `Closes #25`.
- [ ] **Step 4:** Open the pull request, have a fresh agent review the branch, fix real problems, merge, and compare three live numbers with the files
