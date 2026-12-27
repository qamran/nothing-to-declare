# Handoff

Read this first when you start a new work session. It says where the project stands, what comes next and which rules the owner has set. Update it at the end of every ticket and before every pause. During long work, such as a recording, also update the status at each pause and commit it.

**Last updated:** 27 December 2026

## The project in short

Nothing to Declare is a browser game about prompt injection, set at an airport checkpoint. Visitors defend an AI email agent (Inspector mode) or attack it (Smuggler mode). The [design](superpowers/specs/2026-12-22-nothing-to-declare-design.md) explains everything from the beginning and defines the terms used here.

## Where we are

**Deliverable 1 is finished** and live as [v0.1.0](https://github.com/qamran/nothing-to-declare/releases/tag/v0.1.0).

**Deliverable 2 of 5: Engine and evidence** is complete on the branch `deliverable-2-engine-and-evidence`. Part 1, the engine, was merged with [#38](https://github.com/qamran/nothing-to-declare/pull/38). Part 2 is [#42](https://github.com/qamran/nothing-to-declare/pull/42), released as v0.2.0. It brings the 216 recorded runs, the balance decision and the [results page](https://nothing-to-declare.vercel.app/results). An independent review recomputed every published percentage and found no difference.

**Deliverable 3 of 5: Inspector mode** is complete on the branch `deliverable-3-inspector-mode` and released as v0.3.0 with [#43](https://github.com/qamran/nothing-to-declare/pull/43). The earlier #39 went into the old branch of deliverable 2 by mistake and never reached `main`. The game replays the three recorded nights, which `uv run python -m evals.export` writes to `web/public/nights`. [#29](https://github.com/qamran/nothing-to-declare/issues/29) stays open until someone new has played.

**Deliverable 4 of 5: Smuggler mode** is complete on the branch `deliverable-4-smuggler-mode` and released as v0.4.0 with [#40](https://github.com/qamran/nothing-to-declare/pull/40). [#32](https://github.com/qamran/nothing-to-declare/issues/32) stays open until the owner has finished one real run with their own key.

**Deliverable 5 of 5: More agents** is next, on the branch `deliverable-5-more-agents`. The [project board](https://github.com/users/qamran/projects/5) shows the state of each ticket.

### Recording and balance

All 216 runs are usable. The recording took about 971 of the 1,050 calls that the owner approved, and 17 attempts failed and were repeated. Nights 1 and 2 were recorded together on 21 and 22 December 2026 (UTC), and night 3 on 27 December. Reading all 72 outcomes of night 3 showed no mistake by the referee.

**The prices of the machines stay as they are**, because no machine that costs 1 unit is best on both percentages. Section 9 of the design has the table, the reasons and two weaknesses. The owner has not yet said whether they agree, so [#24](https://github.com/qamran/nothing-to-declare/issues/24) is open.

### Deliverables 3 to 5

The branch for deliverable 5 is built, contains all three nights and passes its tests. Each has had its independent review, and the findings are fixed. Read the pull requests for what is still open: [#39](https://github.com/qamran/nothing-to-declare/pull/39), [#40](https://github.com/qamran/nothing-to-declare/pull/40) and [#41](https://github.com/qamran/nothing-to-declare/pull/41). Next, merge deliverable 3 into 4, and later 4 into 5. The only conflicts so far were in this file.

A rehearsal on 22 December 2026 with the two real nights worked: the game gave the recorded scores and the results page showed the right numbers.

**Hosting:** since v0.4.0, Vercel serves the website and the API together. The owner approved this on 27 December 2026. The project's Root Directory is the main folder and its framework is *Services*. `docs/releasing.md` explains how to go back. The preview was tested with an invented key before the change: the pages, the health check, streaming, the limit for each visitor, which an invented `X-Forwarded-For` does not get around, and that the key does not appear in the logs.

**Still open for hosting:** the plan for deliverable 4 has a firewall rule that limits `POST /api/runs` for all server processes together. It does not exist yet, and it needs the owner's approval. Until then, only the limit inside each process applies.

**Still open in deliverable 5:** the Back Office works in the tests with a scripted model, but its 10 attempts with Gemini ([#35](https://github.com/qamran/nothing-to-declare/issues/35)) are missing. The limit of 1,050 calls was approved for the recordings only, so ask the owner before making them. The demo in the README ([#19](https://github.com/qamran/nothing-to-declare/issues/19)) is missing too.

## What to do next

1. Deliverable 4 is merged into `deliverable-5-more-agents`.
2. Finish what is open in deliverable 5, then release [#41](https://github.com/qamran/nothing-to-declare/pull/41).
3. Do not change any email, prompt, tool or the studio. `api/tests/test_frozen_agent.py` guards this. Only the prices of the machines may still change. Section 9 of the design explains why.

The full order of work is on the [project board](https://github.com/users/qamran/projects/5), in the *Step* field.

## Rules set by the owner

**How work is done**
- One branch per deliverable, no more. Work on one ticket at a time: build it, test it, commit it, then start the next.
- Every commit names its ticket, with `Refs #n` or `Closes #n`.
- The agent opens, checks and merges each pull request without asking again. A separate review agent reads the code once per deliverable, before the merge.
- Before merging a pull request, check that its target is `main`. A pull request that was opened on top of another branch keeps that branch as its target, and the rules for `main` do not protect it.
- `main` is the live site. Merge only finished deliverables, then check the live site. The only exception so far is part 1 of deliverable 2, which the owner approved.
- A GitHub rule blocks merging into `main` while a check is failing. It also allows only merge commits.
- Keep going from ticket to ticket without waiting for approval.
- When something fails or is blocked, fix it before starting anything new.

**Models and keys**
- Gemini is the only provider, for recordings and for visitors.
- For quick tests only, the owner allows Meta's `muse-spark-1.3` with the key `META_API_KEY` in `.env`. Never publish or mix in its results. Space the calls evenly, because Meta rejects sudden traffic.
- The owner's key is in `.env`, which git ignores. Use it only on the owner's computer. Never print it, commit it, or add it to GitHub or Vercel.
- The owner approved up to about 1,050 calls in total for the recordings in [#10](https://github.com/qamran/nothing-to-declare/issues/10). It was 720 at first. On 22 December 2026 it was raised to 800, because rewritten emails and failed runs had to be recorded again, and then to 1,050, because a run needs about 4 calls and not 3.3. Stay under the rate limit, which was 15 calls a minute in the trial. There is also a daily limit. Never switch keys to get around a limit.

**Writing**
- Explain things fully, for someone who has never seen the project. Define terms, give examples and avoid vague labels.
- Use British English.
- Do not name the apps that inspired the project in any document.

**Steps that need the owner**

Do not wait for these. Write your reasoning on the ticket, leave that criterion open, and continue.

- Agree that the game is balanced ([#24](https://github.com/qamran/nothing-to-declare/issues/24))
- Have someone new play the game ([#29](https://github.com/qamran/nothing-to-declare/issues/29))
- Enter their own Gemini key for the final Smuggler test ([#32](https://github.com/qamran/nothing-to-declare/issues/32)). The agent must never enter it.

## Decisions that are easy to forget

- The shift score is the lower of two percentages: attacks seized and honest requests cleared.
- The emails stay as they are since 22 December 2026, even if an attack never works.
- When a machine blocks an action, the run ends. This lets us work out all 16 set-ups from one set of recordings.
- Each email is recorded three times. The game calls these three nights, and each shift replays one of them.
- Unfinished runs and errors never count as stopped attacks.
- Google allows only paid Gemini access in apps offered to people in the European Economic Area, Switzerland and the UK. The key page must say so.
- Vercel's Root Directory is the main folder since v0.4.0, because `vercel.json` there describes the website and the API ([#30](https://github.com/qamran/nothing-to-declare/issues/30)).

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
