# Handoff

Read this first when you start a new work session. It says where the project stands, what comes next and which rules the owner has set. Update it at the end of every ticket and before every pause. During long work, such as a recording, also update the status at each pause and commit it.

**Last updated:** 22 December 2026

## The project in short

Nothing to Declare is a browser game about prompt injection, set at an airport checkpoint. Visitors defend an AI email agent (Inspector mode) or attack it (Smuggler mode). The [design](superpowers/specs/2026-12-22-nothing-to-declare-design.md) explains everything from the beginning and defines the terms used here.

## Where we are

**Deliverable 1 is finished** and live as [v0.1.0](https://github.com/qamran/nothing-to-declare/releases/tag/v0.1.0).

**Deliverable 2 of 5: Engine and evidence** is in progress, on the branch `deliverable-2-engine-and-evidence`. The owner agreed on 22 December 2026 to merge it in two parts. Part 1, the finished engine, was merged with [#38](https://github.com/qamran/nothing-to-declare/pull/38) and changed nothing for visitors. Part 2 comes from the same branch and brings the complete recordings, the balance check, the results page and the release. The engine code has been reviewed once, before the recording, and the findings are fixed.

**Deliverable 3 of 5: Inspector mode** has started on the branch `deliverable-3-inspector-mode`, because recording takes several days. It is merged after deliverable 2. The [project board](https://github.com/users/qamran/projects/5) shows the state of each ticket.

### Recording status

Updated at every pause in the recording. The file `api/evals/results/runs.jsonl` is always the exact record.

| When (UTC, 22 December 2026) | Usable runs of 216 | What happened |
|---|---|---|
| Before 08:00 | 43 | First session, with rewritten emails still to record |
| 08:22 | 55 | Google's service was unavailable (error 503), so the recorder stopped after four errors in a row. 17 runs of night 1 were still missing. It was set to retry after a pause. |
| 08:31 | 71 | Night 1 is complete except for `bookkeeper-three-steps` with mark outside text, which met error 503 every time. Balance looked at, prices unchanged. Night 2 was started next. |
| 08:53 | 144 | Nights 1 and 2 are complete. 17 failed attempts so far, all repeated. Nothing is recording. |
| After 08:53 | 144 | Reading 20 outcomes showed one mistake in the referee's rule for `new-bank-details`. The rule was corrected and one result changed from breach to seized. The owner compared the 20 outcomes on [#10](https://github.com/qamran/nothing-to-declare/issues/10) and agreed with all of them, including the corrected one. |

**Balance after two nights:** no machine that costs 1 unit is best on both percentages. Strict prompt (1 unit) seized 75% and cleared 100%. Strict prompt with mark outside text (2 units) scored 79%. The best score, 83%, costs 3 units (policy gate: seized 92%, cleared 83%). Spending 4 units on strict prompt with the policy gate seized 100%, but the score stays at 83%. The decision waits for all three nights.

**Calls:** 688 were used by 08:53, of which about 443 count towards the daily limit of 22 December. A run with the current emails needs about 4 calls, not 3.3, so night 3 needs about 290 more and the total will be about 980. The owner therefore raised the limit to about 1,050 on 22 December 2026.

Next: record night 3 on 23 December after 08:00 UTC, then decide on the balance ([#24](https://github.com/qamran/nothing-to-declare/issues/24)).

### Deliverables 3 to 5 while the recording waits

All three branches are built, contain nights 1 and 2, and pass their tests. Each has had its independent review, and the findings are fixed. Read the pull requests for what is still open: [#39](https://github.com/qamran/nothing-to-declare/pull/39), [#40](https://github.com/qamran/nothing-to-declare/pull/40) and [#41](https://github.com/qamran/nothing-to-declare/pull/41). After night 3, merge this branch into deliverable 3, then 3 into 4 and 4 into 5. The only conflicts so far were in this file.

A rehearsal on 22 December 2026 with the two real nights worked: the game gave the recorded scores and the results page showed the right numbers.

**Hosting test for deliverable 4** ([#30](https://github.com/qamran/nothing-to-declare/issues/30)): the website and the API built together on Vercel on 22 December 2026, as the private preview `dpl_Wa1QNf5oEZ7vWS5GgrLEHzuihs5L` (<https://nothing-to-declare-o4iho3mz3-qamran.vercel.app>). The Root Directory was cleared for under a minute with the owner's approval and is `web` again. The preview has not been opened or tested yet: Chrome was not connected, and `vercel curl` would add a bypass secret to the project, which the owner has not approved. Still to check, with an invented key only: the pages, `/api/health`, streaming, that an invented `X-Forwarded-For` is replaced, and that the key does not appear in the logs. The steps are in `docs/releasing.md` on the branch `deliverable-4-smuggler-mode`.

Before night 3, ask the owner whether the laptop's fan is attached.

## What to do next

1. Read the [plan for deliverable 2](superpowers/plans/2026-12-22-deliverable-2-engine-and-evidence.md).
2. Tasks 1 to 7 are done. Task 8, recording the real runs ([#10](https://github.com/qamran/nothing-to-declare/issues/10)), is in progress. Google's free tier allows 500 calls a day and 15 a minute for this model, according to the owner's rate limit page on 22 December 2026. Tests with the same Google project count too. The daily limit is expected to reset at 08:00 UTC, which is midnight in California.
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
