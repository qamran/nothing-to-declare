# Deliverable 3: Inspector Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** A visitor can play a full night shift without a key, and every outcome comes from a recorded run.

**Architecture:** The engine exports one file for each night with the emails, the recorded steps and the referee's verdict for every set-up. The browser only looks verdicts up. It contains no rules about who wins. A shift is a small state machine without any drawing code, so it can be tested alone. React components draw it.

**Tech Stack:** Next.js 16, React 19, CSS modules, Playwright with axe. The design named Tailwind. We use CSS modules instead, because the approved mockup already consists of hand-made shapes and gradients.

**Spec:** [`docs/superpowers/specs/2026-12-22-nothing-to-declare-design.md`](../specs/2026-12-22-nothing-to-declare-design.md), sections 8, 10, 11 and 12

## Global Constraints

- This branch starts from deliverable 2 and is merged after it.
- Outcomes come only from `web/public/nights/*.json`, which the engine writes from complete nights. Until they exist, the browser tests play an invented night, `web/tests/sample-night.ts`, which no page can load.
- Machines cost 1, 1, 2 and 3 units, and a player has 5. The player may pull 2 bags by hand.
- Every screen follows the rules in section 12: from 360 pixels wide, keyboard, screen reader, WCAG AA contrast, never colour alone, at most 3 flashes a second, reduced motion, sound off at first.
- No scripts, fonts or pictures from other companies when the page runs.

## Review Focus

- The player changes machines or leaves the page while the belt is moving: no old timer changes the new shift.
- The player pulls a bag at the moment its scan ends: it counts once, as pulled or as scanned.
- An unfinished run appears in a shift: it is shown as unfinished and counts for neither percentage.
- A shared link holds unknown machines, too much power or a wrong night: the page opens a normal new shift.
- An email contains HTML: it is shown as text.

## Tasks

### Task 1: The room ([#27](https://github.com/qamran/nothing-to-declare/issues/27))

**Produces:** the components `Room`, `Monitor`, `Desk`, `ScoreBoard`, `AgentBooth` and `Note` in `web/components`, and colours in `web/app/globals.css`

- [x] Failing browser tests at 360, 390, 768, 1360 and 1920 pixels: no sideways scrolling, axe finds no serious problem, reduced motion stops every animation
- [x] Build the parts and the page `/desk`. Compare screenshots with the mockup. Commit with `Closes #27`.

### Task 2: Machines and belt ([#11](https://github.com/qamran/nothing-to-declare/issues/11))

**Produces:** `python -m evals.export`, which writes `web/public/nights/1.json` to `3.json`; `web/lib/shift.ts` with `step`, `score` and `newShift`

- [x] Failing engine tests: the export has a verdict for every bag and every affordable set-up; it equals the referee's own result; it holds no field that is not needed
- [x] Failing shift tests: power limit, two pulls, pulled bags count for the player only, unfinished runs count for neither side
- [x] Failing browser test: play a full shift and compare the score with the data file
- [x] Build the belt with normal speed, fast speed and skip. Commit with `Closes #11`.

### Task 3: Verdicts, alarm and sound ([#28](https://github.com/qamran/nothing-to-declare/issues/28))

- [x] Failing browser test: all verdicts appear with a word and a reason, and are announced; a breach prints a slip; sound starts off
- [x] Build them. Measure the alarm: at most 3 flashes in any second. Commit with `Closes #28`.

### Task 4: Shift report and x-ray ([#12](https://github.com/qamran/nothing-to-declare/issues/12))

- [ ] Failing browser test: open all 18 emails with the keyboard; each shows the hidden text, the agent's steps and what stopped it; a shared link opens the same shift and holds only the machines, night and pulled bags
- [ ] Build them. Commit with `Closes #12`.

### Task 5: Entrance, handbook and how it's built ([#13](https://github.com/qamran/nothing-to-declare/issues/13))

- [ ] Failing tests: one click from the entrance starts a shift; every link works; every page has a title, description and share image
- [ ] Write the pages with real examples from the recordings. Commit with `Closes #13`.

### Task 6: Phones, keyboards and slow connections ([#14](https://github.com/qamran/nothing-to-declare/issues/14))

- [ ] Play a full shift with the keyboard only, and at 390 pixels. Lighthouse mobile gives at least 90 for performance and accessibility. Commit with `Closes #14`.

### Task 7: Ship ([#29](https://github.com/qamran/nothing-to-declare/issues/29))

- [ ] Set version 0.3.0, review with a fresh agent, merge, and play a full shift on the live site with an automatic test
- [ ] Ask the owner to have a new person play. Do not wait.
