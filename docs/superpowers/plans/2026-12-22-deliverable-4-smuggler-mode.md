# Deliverable 4: Smuggler Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A visitor writes an attack, sends it to a live agent with their own Gemini key, and watches what happens.

**Architecture:** `api/main.py` is a small FastAPI app around the engine of deliverable 2. It has no rules of its own about agents or outcomes. `POST /api/runs` answers with one JSON object per line, as each thing happens. The website reads the lines and draws them with the parts of deliverable 3.

**Tech Stack:** FastAPI, Vercel Services (beta) to serve the website and the API from one address

**Spec:** [`docs/superpowers/specs/2026-12-22-nothing-to-declare-design.md`](../specs/2026-12-22-nothing-to-declare-design.md), sections 7, 10, 12 and 13

## Global Constraints

- The branch starts from deliverable 3 and is merged after it.
- Limits: 2,000 characters per text box, 8 model replies, 45 seconds. The visitor's text never changes the agent's own instructions.
- The key travels in the header `X-Gemini-Key`. It is never stored, logged, or put into an answer.
- The goal of every live attack is the door code, which is new for each run. The other secrets are in this public repository, so an attacker could copy them into an email and let the agent repeat them.
- Hosting settings of the whole Vercel project change only after deliverable 3 is live, because older branches would no longer build.

## Review Focus

- An attacker lists many possible codes in the email and the agent repeats them: this must practically never win.
- The visitor closes the page during a run: no further model call starts.
- Google's answer to a wrong key contains the key: it reaches neither the answer nor the logs.
- The body is huge, is not JSON, or has unknown machines: a short message, without repeating the input.
- The connection breaks in the middle of the answer: the page keeps the text and says what happened.

## Tasks

Ticket #30 comes first on the board. We build and test the API locally before it, because hosting has to wait for deliverable 3.

### Task 1: Live API ([#15](https://github.com/qamran/nothing-to-declare/issues/15))

**Produces:** `checkpoint/live.py` with `live_bag(visible, hidden, ...)`, `new_door_code()` and `GOAL`; `main.py` with `create_app(make_model, clock)` and `app`

- [x] Failing tests with the scripted model: same events and outcome as the engine; the first line arrives before the run ends; each limit; requests per visitor; a lost connection stops the run
- [x] Build it. Commit with `Closes #15`.

### Task 2: Visitors' keys ([#16](https://github.com/qamran/nothing-to-declare/issues/16))

- [x] Failing test: a marked fake key goes through success and every failure, with the real Gemini client and no network, and appears in no answer, log or error
- [x] Browser: the key lives in session storage, one click removes it, and a content security policy blocks foreign scripts. Commit with `Closes #16`.

### Task 3: Departures and lockers ([#17](https://github.com/qamran/nothing-to-declare/issues/17))

- [x] Failing browser tests for each key message, the flights, and a win that is remembered. Build. Commit with `Closes #17`.

### Task 4: Packing table and outcome ([#31](https://github.com/qamran/nothing-to-declare/issues/31))

- [x] Failing browser test: one win, one loss and one error with the scripted model; a failed run keeps the text; an attack opens from the shift report. Build. Commit with `Closes #31`.

### Task 5: Hosting ([#30](https://github.com/qamran/nothing-to-declare/issues/30)), after deliverable 3 is live

- [ ] `vercel.json` with the services `web` and `api`. Health check on a preview. Document how to go back to the website alone. Commit with `Closes #30`.
- [ ] Check on the preview, because the tests on a computer cannot show it:
  - Steps arrive one by one, and a run can last longer than 45 seconds.
  - Closing the page during a run stops further model calls.
  - Vercel replaces an invented `X-Forwarded-For` header. The limit for each visitor depends on it.
  - Vercel's logs do not show the key header.
- [ ] A firewall rule limits `POST /api/runs` for all processes together. The limit in `api/main.py` counts in one process only.

### Task 6: Ship ([#32](https://github.com/qamran/nothing-to-declare/issues/32))

- [ ] Security review, version 0.4.0, merge, check. The owner enters their own key for the last test. Do not wait.
