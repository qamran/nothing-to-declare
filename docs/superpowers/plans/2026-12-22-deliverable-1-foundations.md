# Deliverable 1: Foundations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every change is traceable to a ticket, checked automatically, and proven to be live after a merge.

**Architecture:** Small Python scripts, with no dependencies, hold the rules so they can be tested on any computer. GitHub Actions only calls those scripts. The website publishes its own version and commit at `/version.json`, so a script can prove that the live site is the merged code.

**Tech Stack:** Python 3.13 standard library and `unittest`, Next.js 16, GitHub Actions, Vercel.

**Spec:** [`docs/superpowers/specs/2026-12-22-nothing-to-declare-design.md`](../specs/2026-12-22-nothing-to-declare-design.md), section 15

## Global Constraints

- One branch, `deliverable-1-foundations`, and one pull request for the whole deliverable. Merge with a merge commit, so each ticket's commit is kept.
- Every commit message names its ticket with `Refs #n` or `Closes #n`.
- Checks use no secrets and have read-only permissions. Only the release job may write, and only to create the tag and release.
- Actions from other people are pinned to a full commit id.
- Checks finish in under 5 minutes.
- `main` is the live site. Vercel publishes it. No Vercel token is stored in GitHub.
- Text for people is in British English and assumes no knowledge of the project.

## Review Focus

- A pull request description contains shell characters such as `$(...)`: it is treated as text and never run.
- A commit mentions a number that is not a ticket link, such as "step #2 of the plan": it does not count.
- The release job runs twice for the same version: the second run changes nothing and passes.
- The live site still shows the old version for a few minutes: the check waits, then fails with both versions named.
- A docs change is merged without a new version number: no release is made and the job passes.

## Files

| File | Responsibility |
|---|---|
| `scripts/ticket_links.py` | Finds ticket numbers in commit messages and pull request text |
| `scripts/check_live.py` | Waits until a site shows the expected version and commit |
| `scripts/release_notes.py` | Writes release notes from the tickets closed since the last tag |
| `scripts/tests/test_*.py` | Tests for the three scripts |
| `.github/workflows/checks.yml` | All automatic checks |
| `.github/workflows/release.yml` | Runs after a merge: checks, live check, tag, release |
| `.github/ISSUE_TEMPLATE/ticket.yml`, `config.yml` | Form for new tickets |
| `.github/pull_request_template.md` | What a pull request must say |
| `CONTRIBUTING.md` | How work is done, for a newcomer |
| `docs/releasing.md` | How releases and rolling back work |
| `web/app/version.json/route.ts` | Returns `{"version", "commit"}` |

---

### Task 1: Ticket rules ([#20](https://github.com/qamran/nothing-to-declare/issues/20))

**Files:** create `scripts/ticket_links.py`, `scripts/tests/test_ticket_links.py`, the issue form, the pull request template and `CONTRIBUTING.md`.

**Interfaces, produced:**
- `linked_tickets(text: str) -> list[int]`: numbers after `Refs`, `Closes` or `Fixes`, in order, without repeats
- `closed_tickets(text: str) -> list[int]`: the same, without `Refs`
- `commits_without_ticket(commits: list[tuple[str, str]]) -> list[str]`: takes `(id, message)` pairs, returns `"<short id> <first line>"` for each problem
- Commands: `ticket_links.py commits <base> <head>` and `ticket_links.py pull-request`, which reads the environment variable `PR_BODY`. Exit code 1 means a problem was found.

- [ ] **Step 1: Write the failing tests**

```python
self.assertEqual(linked_tickets("Add form\n\nRefs #20, closes #6\nRefs #20"), [20, 6])
self.assertEqual(linked_tickets("Do step #2 of the plan"), [])
self.assertEqual(linked_tickets("prefs #4 and Refs #x"), [])
self.assertEqual(linked_tickets("Closes #6, #21"), [6, 21])
self.assertEqual(closed_tickets("Refs #1\nCloses #2"), [2])
self.assertEqual(commits_without_ticket([("abcdef123", "Fix typo\n\nmore"), ("999", "Ok\n\nRefs #1")]), ["abcdef1 Fix typo"])
```

  Also run the command with `PR_BODY="$(touch pwned) Refs #1"` and with an empty `PR_BODY`: exit codes 0 and 1, and no file is created.

- [ ] **Step 2:** `python -m unittest discover -s scripts/tests` fails, because the module does not exist
- [ ] **Step 3:** Write `ticket_links.py`. Read commits with `git log --no-merges` using a zero byte between commits.
- [ ] **Step 4:** The tests pass
- [ ] **Step 5:** Write the issue form (goal, success criteria, how to check, depends on), the template and `CONTRIBUTING.md`
- [ ] **Step 6:** Commit with `Closes #20`

### Task 2: Automatic checks ([#6](https://github.com/qamran/nothing-to-declare/issues/6))

**Files:** create `.github/workflows/checks.yml`.

**Interfaces, produced:** a reusable workflow (`workflow_call`) that also runs on `pull_request`. Its last job is named `All checks passed`, the only name the GitHub rule needs to know.

- [ ] **Step 1:** Write four jobs. Each has a 5 minute limit.
  - `Ticket links`: pull requests only, runs both commands from task 1. The description is passed as an environment variable.
  - `Scripts`: runs the script tests
  - `Website`: `npm ci`, `npm run typecheck`, `npm run build`, `npm audit --audit-level=high`
  - `Engine`: runs `uv sync`, `ruff`, `mypy` and `pytest` in `api/`, and skips those steps until `api/pyproject.toml` exists
- [ ] **Step 2:** Add `All checks passed`. It always runs, and fails if any job failed or was cancelled.
- [ ] **Step 3:** Prove the commands catch a mistake: add `const x: number = "a"` to a page, see `npm run typecheck` fail, and remove it
- [ ] **Step 4:** Commit with `Refs #6`, push, open the pull request, and see the checks pass in under 5 minutes
- [ ] **Step 5:** Add a GitHub rule for `main`: changes need a pull request and `All checks passed`; no force pushes; no deletion

### Task 3: Releases ([#21](https://github.com/qamran/nothing-to-declare/issues/21))

**Files:** create `scripts/check_live.py`, `scripts/release_notes.py`, their tests, `web/app/version.json/route.ts`, `.github/workflows/release.yml` and `docs/releasing.md`. Modify `web/app/page.tsx` to show the version, and `checks.yml` to test the built site.

**Interfaces:**
- Consumes: `closed_tickets` from task 1 and the reusable workflow from task 2
- Produces: `GET /version.json` returning `{"version": "0.1.0", "commit": "<full id or 'local'>"}`. The commit comes from Vercel's `VERCEL_GIT_COMMIT_SHA`.
- Produces: `wait_until_live(url: str, version: str, commit: str, timeout: float, pause: float) -> None`, raising `NotLive` with the expected and last seen values
- Produces: `notes(tickets: list[tuple[int, str]]) -> str`
- Command: `check_live.py <url> --version <v> --commit <id> [--timeout 600]`

- [ ] **Step 1:** Write failing tests against a small local web server: it answers correctly at once; it is old twice and then correct; it stays old, so `NotLive` names both versions; it returns an error page, then recovers; it returns something that is not JSON
- [ ] **Step 2:** Write failing tests for `notes`: tickets are listed in number order with their titles, and an empty list gives "No tickets were closed in this release."
- [ ] **Step 3:** Write both scripts. The tests pass.
- [ ] **Step 4:** Add the version route and show `v0.1.0` on the page. In `checks.yml`, start the built site and run `check_live.py` against it.
- [ ] **Step 5:** Write `release.yml`. On a push to `main` it runs the checks, then waits for the live site. If no tag exists for the version, it creates the tag and release.
- [ ] **Step 6:** Write `docs/releasing.md`, including how to roll back
- [ ] **Step 7:** Commit with `Refs #21`

### Task 4: Ship deliverable 1

- [ ] **Step 1:** A fresh review agent reads the whole branch. Fix real problems, each in a commit that names its ticket.
- [ ] **Step 2:** Checks pass on the pull request. Merge it with a merge commit.
- [ ] **Step 3:** The release workflow passes, `v0.1.0` exists, and the live `/version.json` shows the merge commit
- [ ] **Step 4:** Try rolling back once and return to the new version. Note the result on #21.
- [ ] **Step 5:** Tick the success criteria on #20, #6 and #21, and move them to Done
