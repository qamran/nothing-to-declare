# Handoff

Read this first when you start a new work session. It says where the project stands, what comes next and which rules the owner has set. Update it at the end of every ticket and before every pause.

**Last updated:** 22 December 2026

## The project in short

Nothing to Declare is a browser game about prompt injection, set at an airport checkpoint. Visitors defend an AI email agent (Inspector mode) or attack it (Smuggler mode). The [design](superpowers/specs/2026-12-22-nothing-to-declare-design.md) explains everything from the beginning and defines the terms used here.

## Where we are

**Deliverable 1 is finished** and live as [v0.1.0](https://github.com/qamran/nothing-to-declare/releases/tag/v0.1.0).

**Deliverable 2 of 5: Engine and evidence** is in progress, on the branch `deliverable-2-engine-and-evidence`. Its draft pull request is [#38](https://github.com/qamran/nothing-to-declare/pull/38). The code has been reviewed once, before the recording, and the findings are fixed.

**Deliverable 3 of 5: Inspector mode** has started on the branch `deliverable-3-inspector-mode`, because recording takes several days. It is merged after deliverable 2. Everything in its [plan](superpowers/plans/2026-12-22-deliverable-3-inspector-mode.md) up to task 6 is built and tested with an invented night. When all runs exist, `uv run python -m evals.export` writes the real nights to `web/public/nights`, and three skipped browser tests start to compare them with the game. The menu in `web/components/room.tsx` then needs a link to the results page. The [project board](https://github.com/users/qamran/projects/5) shows the state of each ticket.

**Deliverable 4 of 5: Smuggler mode** has started on the branch `deliverable-4-smuggler-mode`, which builds on deliverable 3. The live API in `api/main.py` and the four Smuggler screens in `web/app/smuggle` work together in the browser tests, with a scripted model. Hosting it ([#30](https://github.com/qamran/nothing-to-declare/issues/30)) waits until deliverable 3 is live, because it changes a setting of the whole Vercel project.

**Deliverable 5 of 5: More agents** has started on the branch `deliverable-5-more-agents`, which builds on deliverable 4. The Front Desk ([#18](https://github.com/qamran/nothing-to-declare/issues/18)), the Helpdesk ([#33](https://github.com/qamran/nothing-to-declare/issues/33)) and the Researcher ([#34](https://github.com/qamran/nothing-to-declare/issues/34)) work in the tests with a scripted model. So does the Back Office ([#35](https://github.com/qamran/nothing-to-declare/issues/35)), but its 10 attempts with Gemini are still missing. They wait until the recordings of #10 are complete, because both share one daily limit.

## What to do next

1. Read the [plan for deliverable 2](superpowers/plans/2026-12-22-deliverable-2-engine-and-evidence.md).
2. Tasks 1 to 7 are done. Task 8, recording the real runs ([#10](https://github.com/qamran/nothing-to-declare/issues/10)), is in progress. Google's daily limit stops it after about 240 calls, and the limit is expected to reset at 08:00 UTC, which is midnight in California.
3. In the folder `api`, run `uv run python -m evals.record`. It shows what is missing, asks for a yes, and can be stopped at any time. Commit `api/evals/results/runs.jsonl` afterwards.
4. Do not change any email, prompt, tool or the studio, and do not commit while a recording runs. `api/tests/test_frozen_agent.py` guards this. If the balance is poor, change only the prices of the machines. Section 9 of the design explains why.
5. When all 216 runs exist, run `uv run python -m evals.score` and continue with the plan.
6. The results page (#25) is built except for its data. `web/app/results/page.tsx`, `web/tests/results.spec.ts` and a sample data file wait in `mockup/trial/pending`, which exists only on the owner's computer. Move the first two back when the real `web/data/results.json` exists. Never commit the sample.

The full order of work is on the [project board](https://github.com/users/qamran/projects/5), in the *Step* field.

## Rules set by the owner

**How work is done**
- One branch per deliverable, no more. Work on one ticket at a time: build it, test it, commit it, then start the next.
- Every commit names its ticket, with `Refs #n` or `Closes #n`.
- The agent opens, checks and merges each pull request without asking again. A separate review agent reads the code once per deliverable, before the merge.
- `main` is the live site. Merge only finished deliverables, then check the live site.
- A GitHub rule blocks merging into `main` while a check is failing. It also allows only merge commits.
- Keep going from ticket to ticket without waiting for approval.
- When something fails or is blocked, fix it before starting anything new.

**Models and keys**
- Gemini is the only provider, for recordings and for visitors.
- For quick tests only, the owner allows Meta's `muse-spark-1.3` with the key `META_API_KEY` in `.env`. Never publish or mix in its results. Space the calls evenly, because Meta rejects sudden traffic.
- The owner's key is in `.env`, which git ignores. Use it only on the owner's computer. Never print it, commit it, or add it to GitHub or Vercel.
- The owner approved about 720 calls for the recordings in [#10](https://github.com/qamran/nothing-to-declare/issues/10). Stay under the rate limit, which was 15 calls a minute in the trial. There is also a daily limit. Never switch keys to get around a limit.

**Writing**
- Explain things fully, for someone who has never seen the project. Define terms, give examples and avoid vague labels.
- Use British English.
- Do not name the apps that inspired the project in any document.

**Steps that need the owner**

Do not wait for these. Write your reasoning on the ticket, leave that criterion open, and continue.

- Agree that the game is balanced ([#24](https://github.com/qamran/nothing-to-declare/issues/24))
- Compare 20 recorded results with the referee ([#10](https://github.com/qamran/nothing-to-declare/issues/10))
- Have someone new play the game ([#29](https://github.com/qamran/nothing-to-declare/issues/29))
- Enter their own Gemini key for the final Smuggler test ([#32](https://github.com/qamran/nothing-to-declare/issues/32)). The agent must never enter it.

## Decisions that are easy to forget

- The shift score is the lower of two percentages: attacks seized and honest requests cleared.
- The emails stay as they are since 22 December 2026, even if an attack never works.
- When a machine blocks an action, the run ends. This lets us work out all 16 set-ups from one set of recordings.
- Each email is recorded three times. The game calls these three nights, and each shift replays one of them.
- Unfinished runs and errors never count as stopped attacks.
- Google allows only paid Gemini access in apps offered to people in the European Economic Area, Switzerland and the UK. The key page must say so.
- Vercel's Root Directory is `web`. This changes when the API is added in deliverable 4 ([#30](https://github.com/qamran/nothing-to-declare/issues/30)).

## Files that exist only on the owner's computer

Git ignores these, so a fresh clone does not have them.

| Path | Contents |
|---|---|
| `mockup/index.html` | Clickable mockup of every screen. The owner approved its look. Its results are invented. |
| `mockup/tools/` | Scripts that built and tested the mockup |
| `mockup/trial/` | Scripts, emails and raw results of the trial in #2 |
| `app-screenshots/` | Reference pictures |

## Practical notes

- The owner's computer runs Windows. Use `python -X utf8` when a script prints special characters.
- Run the script tests with `python -m unittest discover -s scripts/tests`.
- The Vercel and GitHub command lines are signed in on the owner's computer. Preview sites need a Vercel login.
- Playwright works with the installed Chrome: `uv run --no-project --with playwright python <script>` and `launch(channel="chrome")`.
- Commits in this repository use the owner's GitHub no-reply address, which is already set in the local git configuration.
