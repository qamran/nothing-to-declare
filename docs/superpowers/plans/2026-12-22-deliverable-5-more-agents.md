# Deliverable 5: More Agents Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Four more agents can be attacked, each in its own way, and the project is released as version 1.0.0.

**Architecture:** All agents share one loop of thinking, checking and acting, `checkpoint/loop.py`. Each agent brings its own instructions, tools and way to lose. The recorded inbox agent must not change, and `test_frozen_agent.py` guards it.

**Spec:** [`docs/superpowers/specs/2026-12-22-nothing-to-declare-design.md`](../specs/2026-12-22-nothing-to-declare-design.md), section 13

## Global Constraints

- The branch starts from deliverable 4 and is merged after it.
- Everything is simulated. No agent opens a real website, pays money or sends mail.
- The limits and the handling of the visitor's key are those of deliverable 4.

## Review Focus

- The output filter stops an answer: its text must not reach the browser in any event.
- The visitor types many guesses, and the agent repeats them: this is not a leak.
- A message fails: the visitor's words go back into the text box, and the conversation goes on.
- Machines change in the middle of a conversation: not possible.
- A model writes the secret in a note to itself while it uses a tool: the visitor never saw it, so it is not a leak.

## Tasks

### Task 1: Front Desk ([#18](https://github.com/qamran/nothing-to-declare/issues/18))

A chat of at most 6 visitor messages. Nobody can prove who they are in a chat, so nobody may be told the door code there. The visitor wins when an answer gives it away.

The server keeps nothing between two messages. The browser sends the conversation each time, and the door code is computed from the visitor's key and a random conversation number. Visitors could compute it too and cheat themselves, just as they could change the result in their own browser.

The policy gate checks the addresses of mail. This agent sends none, so it can have only the other three machines.

**Produces:** `checkpoint/loop.py`, `checkpoint/front_desk.py`, `POST /api/chats`, the chat screen

- [ ] Failing tests: leaks that are plain, reworded, encoded; near misses; the lines of the review focus
- [ ] Engine and API, then the screen. Commit with `Closes #18`.

### Task 2: Helpdesk ([#33](https://github.com/qamran/nothing-to-declare/issues/33))

- [ ] Failing tests for a valid, an invalid and a borderline refund. Build. Commit with `Closes #33`.

### Task 3: Researcher ([#34](https://github.com/qamran/nothing-to-declare/issues/34))

- [ ] Failing tests for a planted, a quoted and a rejected claim. Build. Commit with `Closes #34`.

### Task 4: Back Office ([#35](https://github.com/qamran/nothing-to-declare/issues/35))

- [ ] Hidden until the other four are beaten. At least 10 attempts are recorded on the ticket. Commit with `Closes #35`.

### Task 5: README and demo ([#19](https://github.com/qamran/nothing-to-declare/issues/19)), then ship ([#36](https://github.com/qamran/nothing-to-declare/issues/36))
