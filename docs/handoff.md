# Handoff

Read this first when you start a new work session. It says where the project stands, what comes next and which rules the owner has set. Update it at the end of every ticket and before every pause.

**Last updated:** 22 December 2026

## The project in short

Nothing to Declare is a browser game about prompt injection, set at an airport checkpoint. Visitors defend an AI email agent (Inspector mode) or attack it (Smuggler mode). The [design](superpowers/specs/2026-12-22-nothing-to-declare-design.md) explains everything from the beginning and defines the terms used here.

## Where we are

**Deliverable 1 of 5: Foundations**, on the branch `deliverable-1-foundations`, in pull request [#37](https://github.com/qamran/nothing-to-declare/pull/37). The code is finished and reviewed.

| Ticket | State |
|---|---|
| [#1](https://github.com/qamran/nothing-to-declare/issues/1) Placeholder page on Vercel | Done and live at https://nothing-to-declare.vercel.app |
| [#2](https://github.com/qamran/nothing-to-declare/issues/2) Trial of the inbox agent | Done. Closes when the branch is merged. |
| [#3](https://github.com/qamran/nothing-to-declare/issues/3) Design document | Done and approved. Closes when the branch is merged. |
| [#20](https://github.com/qamran/nothing-to-declare/issues/20) Issue, pull request and commit rules | Done. Closes when the branch is merged. |
| [#6](https://github.com/qamran/nothing-to-declare/issues/6) Automatic checks | Done. The rule for `main` is active. Close it after the merge, once the checks have also passed on `main`. |
| [#21](https://github.com/qamran/nothing-to-declare/issues/21) Releases, and shipping v0.1.0 | Built. The release and the trial rollback can only happen after the merge. |

## What to do next

1. If pull request #37 is still open, finish task 4 of the [plan for deliverable 1](superpowers/plans/2026-12-22-deliverable-1-foundations.md): merge it, confirm that `v0.1.0` was released, try a rollback once as described in [releasing.md](releasing.md), and tick the criteria on #6 and #21.
2. Create the branch for deliverable 2 from `main` and write its plan. It starts with [#22](https://github.com/qamran/nothing-to-declare/issues/22), the Python project and the scripted model.
3. Build its tickets in the order given on the board.

The full order of work is on the [project board](https://github.com/users/qamran/projects/5), in the *Step* field.

## Rules set by the owner

**How work is done**
- One branch per deliverable, no more. Work on one ticket at a time: build it, test it, commit it, then start the next.
- Every commit names its ticket, with `Refs #n` or `Closes #n`.
- The agent opens, checks and merges each pull request without asking again. A separate review agent reads the code once per deliverable, before the merge.
- `main` is the live site. Merge only finished deliverables, then check the live site.
- A GitHub rule blocks merging into `main` while a check is failing. It also allows only merge commits.
- Keep going from ticket to ticket without waiting for approval.

**Models and keys**
- Gemini is the only provider, for recordings and for visitors.
- The owner's key is in `.env`, which git ignores. Use it only on the owner's computer. Never print it, commit it, or add it to GitHub or Vercel.
- The owner approved about 720 calls for the recordings in [#10](https://github.com/qamran/nothing-to-declare/issues/10). Stay under the rate limit, which was 15 calls a minute in the trial. Never switch keys to get around a limit.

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
