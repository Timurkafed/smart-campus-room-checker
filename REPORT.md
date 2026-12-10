---
title: "Software Engineering — Assignment #04"
subtitle: "AI-assisted software evolution, refactoring and quality improvement · Smart Campus Room Availability Checker"
author: "Fedorov Timur · Practice group Tue 09–12"
date: "AI assistant used: Claude (Anthropic), model Claude Opus 5.5 · December 2026"
---

# 0. Summary

| Item | Result |
|---|---|
| Starting point | Minimal one-room checker, rebuilt to match the Assignment #03 / Practice #08 contract (AC1–AC6). Git tag `baseline`. |
| New feature | Catalog of **5 fictional rooms**, filter by **capacity** and **equipment**, room switching (F1–F5) |
| Refactoring | 1 file (83 lines) → 5 modules: data / availability rules / filtering / messages / UI |
| Tests | Baseline **6 / 6** passed → final **24 / 24** passed (Vitest 3.2.7, Node 22.23.5) |
| Test strength | 5 bugs added on purpose (incl. the 3 official Practice #07 mutants) → **5 / 5 caught** |
| Defects found and fixed | 2 in the baseline: wrong room name (M1) and "starts exactly now" accepted (§4.5) |
| AI assistant | Claude Opus 5.5 (claude.ai). Every result below was checked by running code, not by trusting the AI text. |

> **Note about the starting point.** The original Assignment #03 code was not available in this workspace.
> The task allows to "reconstruct an equivalent minimal version", so the baseline was rebuilt from the acceptance criteria
> in Assignment #03 and Practices #06–#08 (AC1–AC6). It already contains the fixes for BUG-A and BUG-B from Practice #08.
> Assignment #03 used integer minutes after midnight (`0 ≤ start < end ≤ 1440`). This version uses date + time inputs for
> one day; the time inputs cannot go past 23:59, so the day-end rule is kept by the form itself.

# 1. Task #01 — Codebase analysis

## 1.1 Context given to the AI assistant

The assistant did not get a vague prompt like "improve my app". It got this context package:

```
REPOSITORY MAP (baseline)
  index.html   page: room name, booking list, date/start/end form, result box
  app.js       83 lines: room data + checkAvailability() + DOM init/submit handler
  tests/baseline.test.js   6 Vitest tests for AC1–AC5
  package.json "test": "vitest run"

ACCEPTANCE CRITERIA (must stay true)
  AC1 reject start >= end and past requests      AC2 max 120 minutes
  AC3 reject blocked room                         AC4 reject overlap, allow touching endpoints
  AC5 do not change booking data                  AC6 clear feedback on desktop + mobile

NEW REQUIREMENTS
  >= 4 fictional rooms (id, name, capacity, equipment, blocked, bookings)
  F1 capacity >= attendees   F2 ALL selected equipment   F3 blocked never available
  F4 clear empty state       F5 changing room refreshes the result

CONSTRAINTS
  fictional data only · fixed clock 2026-11-02 10:00 · no login, database or live API
  small steps, no full rewrite · run tests after every change
```

## 1.2 Maintainability risks (with file and line evidence)

All line numbers are from `git show baseline:app.js`.

| ID | Risk | Evidence | Why it matters for the new feature |
|---|---|---|---|
| **M1** | Rule function uses a **global room** instead of its parameter | `app.js:41` → `reason: room.name + ' is available.'` although the function gets `r` as a parameter. **Reproduced:** asking about "Computer Lab 2" returns *"Room 301 is available."* (`evidence/04-baseline-wrong-room-name.txt`) | With many rooms this gives a wrong room name — breaks F5 ("use the chosen room's data") |
| **M2** | **120-minute rule is duplicated** | Rule checked twice: `app.js:28` (rules) and `app.js:66–67` (UI). Message text written twice: `app.js:29` and `app.js:69` | If the limit changes, two places must change; they can easily disagree |
| **M3** | **Result rendering is duplicated** | `out.className = …` + `out.textContent = …` repeated in 4 branches: `app.js:61, 68, 74, 77` | Adding new messages (empty state, filter errors) would add more copies |
| **M4** | **Data, rules and UI in one file**; rules return English sentences, not codes | Whole file `app.js`; `checkAvailability()` returns `reason: 'Maximum booking length…'` (line 29) | Rules cannot be tested or reused without the text; UI cannot change wording without touching rules |
| M5 | Date parsing repeated | `new Date(...)` at `app.js:17, 18, 35, 36, 66` | Small risk: inconsistent parsing of invalid input |

## 1.3 Prioritized improvement plan (made before editing code)

1. **Fix M1 + M4 first** — move rules into a pure module `src/core/availability.js` that only uses its parameters and returns **reason codes**. Reason: the new feature cannot work correctly while M1 exists.
2. **Fix M2** — one constant `MAX_MINUTES`; the UI does not check duration itself anymore.
3. **Add the data module** `src/data/rooms.js` (5 rooms, deep-frozen for AC5).
4. **Add filtering** as a separate pure module `src/core/filters.js` (F1, F2).
5. **Fix M3** — one `showResult()` function and one `messages.js` for all texts. Then build the room list, empty state and F5 on top of it.
6. After every step: `npx vitest run`.

## 1.4 AI suggestion that was rejected / modified

**Rejected: "Use a Strategy pattern for availability rules."** One design option in the AI plan was to make a
`AvailabilityPolicy` interface with classes such as `BlockedRoomPolicy`, `OverlapPolicy`, `DurationPolicy`.
This was rejected. There is only **one** real policy in this project, and Practice #09 says to use Strategy
"ONLY if there are multiple real policies". Classes would add files and code without solving a real problem.
Plain pure functions are enough and are easier to test.

**Modified: "Hide blocked rooms from the filtered list."** Removing blocked rooms from the list would satisfy F3, but the
student would not understand why a big room is missing. The decision was changed: blocked rooms **stay in the list with a
"BLOCKED" label**, and the rule `checkAvailability()` always returns `ROOM_BLOCKED` for them. So F3 is enforced in the rules,
not only in the UI (test T06 and screenshot 03).

# 2. Task #02 — Feature extension

## 2.1 Fictional room catalog (`src/data/rooms.js`)

| ID | Name | Capacity | Equipment | Blocked | Bookings on 2 Nov 2026 |
|---|---|---|---|---|---|
| R301 | Room 301 | 30 | projector, whiteboard | no | 11:00–12:00, 14:00–15:30 |
| R105 | Study Room 105 | 6 | whiteboard | no | 12:00–13:00 |
| LAB2 | Computer Lab 2 | 24 | projector, computers | no | 10:30–12:30 |
| MR1 | Meeting Room 1 | 10 | video-conference, whiteboard, projector | no | — |
| AUD | Main Auditorium | 120 | projector, video-conference | **yes** | — |

The whole catalog is deep-frozen (`Object.freeze` on every object), so no code can change bookings by accident (AC5).

## 2.2 How the user flow works

1. **Requirements:** number of attendees + equipment checkboxes. The list updates on every change.
2. **Choose a room:** only matching rooms are shown (F1, F2). If none match → *"No rooms match your requirements. Try fewer attendees or less equipment."* (F4).
3. **Choose a time** and press *Check availability*. The check uses **only the selected room's bookings**.
4. **Change the room:** if a time is already entered, the result is recalculated at once; otherwise the old result is cleared (F5). If a filter change hides the selected room, the old result is cleared too.

## 2.3 Demonstration (real screenshots, `evidence/screenshots/`)

| # | Scenario | What is shown |
|---|---|---|
| 00 | Baseline (before) | one room only |
| 01 | Successful filter: 10 people + projector → 4 rooms; Room 301 at 11:00–12:00 | *Unavailable — overlaps an existing booking 11:00–12:00* |
| 02 | **Room switch** to Meeting Room 1 (no button press) | *Available — Meeting Room 1 is free at this time* |
| 03 | Switch to Main Auditorium | *Unavailable — Main Auditorium is blocked* |
| 04 | **Unsuccessful filter:** 200 people | empty state message |
| 05 | **Mobile (375 px)**, 16:00–18:01 | *Maximum booking length is 120 minutes.* — layout in one column |

![Filtering + overlap](evidence/screenshots/01-filter-and-overlap.png){width=48%} ![Room switch → available](evidence/screenshots/02-room-switch-available.png){width=48%}

![Empty state](evidence/screenshots/04-empty-state.png){width=48%} ![Mobile, 121 minutes](evidence/screenshots/05-mobile-121-minutes.png){width=30%}

# 3. Task #03 — Refactoring

## 3.1 Before / after module diagrams

Diagram sources (Mermaid, editable): `docs/diagrams/before.mmd`, `docs/diagrams/after.mmd`.

**Before** — one module does everything:

![Before](docs/diagrams/before.png){width=55%}

**After** — data, rules, filtering and UI are separate:

![After](docs/diagrams/after.png){width=95%}

## 3.2 Responsibilities after refactoring

| Module | Responsibility | Knows about DOM? |
|---|---|---|
| `src/data/rooms.js` | fictional rooms, fixed clock, equipment list | no |
| `src/core/availability.js` | AC1–AC5: time validation, overlap, blocked room | no |
| `src/core/filters.js` | F1–F2 + attendee input validation | no |
| `src/ui/messages.js` | reason code → user text (only place with wording) | no |
| `src/ui/app.js` | read inputs, render list / empty state / result, F5 events | yes |

## 3.3 Design decisions and justification

**D1 — Rules return reason codes, not sentences.** `checkAvailability()` returns
`{ available, reasonCode, conflict? }`, for example `{ available:false, reasonCode:'OVERLAP' }`.
*Why:* tests compare exact codes, so a change of wording never breaks a rule test; all text lives in one file (`messages.js`),
which fixes M2/M3 duplication and would make translation easy.
*Trade-off:* one more module and a `switch` that must be updated for every new code.

**D2 — Rules take the room as a parameter and use no global state.** `checkAvailability(room, start, end, now)` and
`filterRooms(rooms, filter)` are pure functions; the clock `now` is also a parameter.
*Why:* this removes M1 (the wrong room name) by design, makes F5 correct (the chosen room's bookings are the only input),
and makes tests repeatable because the time is fixed.
*Trade-off:* the UI must pass more arguments.

**D3 — Half-open time intervals.** `overlaps()` uses `start < bookingEnd && end > bookingStart`.
*Why:* touching endpoints (12:00–13:00 after 11:00–12:00) are allowed (AC4). The old BUG-A from Practice #08 used `<=`; test T07 now protects against it.

**D4 — Deep-frozen data instead of copying.** *Why:* AC5 is guaranteed by the language, not only by careful code.
*Trade-off:* adding a booking later would need a new array (acceptable — booking creation is out of scope).

## 3.4 Behaviour stayed the same

The six baseline checks (AC1–AC5) were rewritten as T01–T09 against the new modules and all pass.
The visible messages for duration, past time and start ≥ end are the same strings as before.
One intended change: the success message now names the **chosen** room (this fixes M1).

# 4. Task #04 — Automated testing

## 4.1 Commands

```bash
npm install
npx vitest run --reporter=verbose        # full output saved in evidence/02-final-tests.txt
```

Tools: Vitest 3.2.7, jsdom 26 (simulated browser for UI tests), Node 22.23.5.

## 4.2 Test list and results

| ID | Requirement | What is checked | Result |
|---|---|---|---|
| T01 | AC1 | start = end and start > end → `END_BEFORE_START` | Pass |
| T02 | AC1 | 08:00–09:00 (before 10:00 "now") → `IN_PAST` | Pass |
| T03 | AC1 | empty start time → `INVALID_INPUT` | Pass |
| T04 | AC2 boundary | **exactly 120 min** (16:00–18:00) → available | Pass |
| T05 | AC2 boundary | **121 min** (16:00–18:01) → `TOO_LONG` | Pass |
| T06 | AC3 / F3 | blocked room with zero bookings → `ROOM_BLOCKED` | Pass |
| T07 | AC4 boundary | **touching** 12:00–13:00 and 13:00–14:00 → available | Pass |
| T08 | AC4 boundary | **overlap by 1 minute** 11:59–13:00 → `OVERLAP` + conflict times | Pass |
| T09 | AC5 | no data change after checks; catalog is frozen | Pass |
| T10 | F5 (rules) | same time: Room 301 unavailable, Meeting Room 1 available | Pass |
| T11 | F1 boundary | **exact capacity** 6 = 6 → Study Room 105 included | Pass |
| T12 | F1 boundary | **insufficient capacity** 7 > 6 → excluded | Pass |
| T13 | F2 | projector + whiteboard → only R301, MR1 | Pass |
| T14 | F2 | no equipment selected → all 5 rooms | Pass |
| T15 | F4 | 500 people / impossible equipment → empty list | Pass |
| T16 | input | attendees 0, 2.5, empty → `INVALID_ATTENDEES` | Pass |
| T17 | AC5 | filtering does not change the catalog | Pass |
| T18 | **UI** F1, F2, F4 | real `index.html` in jsdom: list shrinks, empty-state text appears | Pass |
| T19 | **UI / integration** F5 | check Room 301 → error; click Meeting Room 1 → result changes to *Available* without pressing the button | Pass |
| T20 | **UI** AC2, AC3, AC6 | blocked room message; 121-minute message; red/green style class | Pass |
| T21 | **UI** AC6 | invalid attendees feedback; "Please choose a room first." | Pass |
| T22 | AC1 boundary | **starts exactly now** (10:00–10:30, now = 10:00) → `IN_PAST`; 10:01 → available | Pass |
| T23 | AC4 boundary | **touching before** 10:30–11:00 (booking 11:00–12:00) → available | Pass |
| T24 | AC4 | **contains** 10:30–12:30, **inside** 11:15–11:45, **identical** 11:00–12:00 → `OVERLAP` | Pass |

**Total: 24 / 24 passed** (20 unit tests, 4 UI/integration tests).
T22–T24 follow the official Practice #07 boundary plan (cases T02, T08, T10–T12 there).

Real output (end of `evidence/02-final-tests.txt`):

```
 ✓ tests/filters.test.js > Filter input validation > T17 filtering does not change the catalog

 Test Files  3 passed (3)
      Tests  24 passed (24)
```

## 4.3 Are the tests strong enough? (mutation check)

A test suite that always passes proves little. Small bugs were added to the code one at a time, the tests were run,
and the code was restored (`evidence/03-mutation-check.txt`). M1–M3 are the official Practice #07 mutation challenge.

| Bug added on purpose | Tests that failed | Caught? |
|---|---|---|
| M1 reject duration `>= 120` instead of `> 120` | T04, T24 | yes |
| M2 touching endpoints treated as overlap (old BUG-A) | T07, T23 | yes |
| M3 blocked-room rejection removed | T06, T20 | yes |
| M4 accept a start that equals "now" | T22 | yes |
| M5 capacity uses `>` instead of `>=` | T11, T18 | yes |
| (code restored) | none — 24 / 24 | — |

## 4.4 A problem found by running the tests

The first run of the UI tests failed: `TypeError: The URL must be of scheme file` at `tests/ui.test.js:9`.
The suggested way to read `index.html` (`new URL('../index.html', import.meta.url)`) does not work inside jsdom.
It was replaced with `path.resolve(__dirname, '../index.html')`, then all UI tests passed.
This is an example of why "the AI says it works" is not evidence: only the real run showed the problem.

## 4.5 A defect found by checking against the course test plan

The first final version had **21 / 21 passing tests and still a bug**. When the suite was compared with the official
Practice #07 boundary plan, case *"540–570 (starts now) → false"* was missing. Assignment #03 says the start must be
**strictly after** now, but the code used `start < now`, so a request starting exactly at 10:00 was *Available*.
The same bug is in the baseline (`evidence/05-baseline-starts-now.txt`).

Fix: `start <= now` → `IN_PAST` in `src/core/availability.js`, message *"Start time must be later than the current time."*,
new test T22, and mutant M4 proves T22 catches it. Lesson: passing tests only prove the cases they contain —
the expected results must come from the acceptance criteria, not from the AI or the current code.

# 5. Task #05 — Quality evaluation

| Measure | Original (`baseline`) | Final (`a04-final`) | How it was measured |
|---|---|---|---|
| Automated tests passed / total | **6 / 6** | **24 / 24** | `npx vitest run` on each version (`evidence/01-baseline-tests.txt`, `evidence/02-final-tests.txt`) |
| Requirements covered by tests | AC1–AC5 | AC1–AC6 + F1–F5 (+ 4 UI tests) | mapping table in §4.2 |
| Duplicated logic locations | **13** in 3 areas | **3** (one per area) → **10 removed** | `grep` on `git show baseline:app.js` vs `src/`: 120-min rule/message 4 → 1 constant; result rendering 4 → 1 `showResult()`; date parsing 5 → 1 `toDate()` |
| Modules / responsibilities | 1 file (83 lines): data + rules + UI | 5 modules (268 lines): data, rules, filters, messages, UI | `wc -l`, diagram §3.1 |
| Known defects | 2: wrong room name (M1) and "starts now" accepted (§4.5) — both reproduced | none known; both fixed (T10, T19, T22) | `evidence/04-…txt`, `evidence/05-…txt` |
| Test strength | not measured | 5 / 5 injected bugs caught | §4.3 |
| Browser console errors (demo run) | — | 0 | Playwright run used for screenshots |

**Remaining limitations**

1. **Only one day.** All bookings are on 2 Nov 2026; there is no calendar view and no booking creation (out of scope).
2. **Fixed clock and local time zone.** `NOW` is hard-coded; dates are parsed in the browser's local time zone. A real system would need a server clock and explicit time zones.
3. **No automatic accessibility check.** Labels and `aria-live` are used and the mobile layout was checked on a 375 px screenshot, but no tool like axe was run.
4. **Line count grew** (83 → 268) because of new features; size alone is not a quality measure.

# 6. Task #06 — AI reflection

I used Claude (Anthropic, model Claude Opus 5.5) in claude.ai. I did not ask it to "make the app better". I gave it a
short repository map, the six acceptance criteria from Practice #08, the new rules F1–F5 and the limits of the project:
fictional data, a fixed clock, no database and no full rewrite.

The most useful suggestions were to make the rules pure functions that return reason codes, and to put all user text in
one module. The analysis also found a real
bug: the old function always printed "Room 301" even when it was asked about another room. I checked this myself by
running the old code with a different room. Two suggestions were not correct for this project. A Strategy pattern with
policy classes was too heavy, because there is only one booking policy. Also, the first way of loading `index.html` in the
UI tests did not work in jsdom, and the test run showed the error at once. The worst miss: all 21 first tests passed, but
a request starting exactly "now" was still accepted. I found it only by comparing the tests with the Practice #07 plan.

I personally checked the results by running `npm test` on the old and the new version, by opening the page on desktop
and mobile size, and by reading the diff before each commit. Tests changed my decisions. Because of the boundary
tests (120 vs 121 minutes, 6 vs 7 people, touching vs overlapping), I could refactor without fear. When I added five bugs
on purpose, the tests caught all of them.

Next, I would add an automatic accessibility check, use explicit time zones, and allow more than one day of bookings.

*(≈ 290 words)*

# Appendix A — AI evidence

| Field | Record |
|---|---|
| Tool / model | Claude (Anthropic) in claude.ai — model Claude Opus 5.5 |
| Date | 10 December 2026 |
| Workflow | inspect baseline → record baseline tests → give context (§1.1) → plan (§1.3) → one change per commit → run tests after each step → mutation check → screenshots |

## A.1 Selected prompts (summary) and outputs

| # | Prompt summary | Output used | Problems found | Decision / change | Verification |
|---|---|---|---|---|---|
| 1 | "Here is the repository map, AC1–AC6, F1–F5 and constraints (§1.1). List maintainability risks with file/line evidence. Do not edit code." | Risks M1–M5 | M1 needed proof | Accepted after reproducing M1 | `node` run → `evidence/04-…txt` |
| 2 | "Propose a small step-by-step plan, not a full rewrite." | Plan in §1.3, two design options | Strategy pattern option too heavy | Strategy **rejected** (§1.4) | Practice #09 rule: pattern only for multiple real policies |
| 3 | "Extract pure availability rules with reason codes; keep behaviour." | `src/core/availability.js` | — | Accepted | T01–T10 pass |
| 4 | "Add 5 fictional rooms and capacity/equipment filtering." | `rooms.js`, `filters.js` | Blocked rooms were hidden from the list | **Modified:** show with label, enforce in rules (§1.4) | T06, T13–T17, screenshot 03 |
| 5 | "Build the UI: room list, empty state, refresh on room change, one render function." | `src/ui/app.js`, `messages.js`, `index.html` | — | Accepted | T18–T21, screenshots 01–05 |
| 6 | "Write tests incl. 120/121, touching/overlap, exact/insufficient capacity and one UI test." | `tests/*.test.js` | UI test failed: `ERR_INVALID_URL_SCHEME` | Fixed file path (§4.4) | 21 / 21 pass |
| 7 | "Check that the tests catch real bugs." | mutation script | — | Accepted | 5 / 5 caught (`evidence/03-…txt`) |
| 8 | "Compare our tests with the Practice #07 boundary plan T01–T14." | missing cases list | **"starts now" was accepted** — a real defect | Fixed rule + T22–T24 (§4.5) | 24 / 24 pass, mutant M4 caught |

## A.2 What was verified by a human, not by the AI

- Test results come from real command runs saved in `evidence/`, not from AI statements.
- The baseline bug M1 was reproduced by running the old code.
- Screenshots were taken from the real page in a browser (Chromium via Playwright).
- Every diff was read before commit; Git history: `baseline` → 4 focused commits → `a04-final`.

# Appendix B — Deliverables checklist

| Required | Where |
|---|---|
| Source code, initial and final | Git tags `baseline` and `a04-final` (commit IDs in `git log`) |
| README with setup, run and test commands | `README.md` |
| Test files and real execution results | `tests/`, `evidence/01-baseline-tests.txt`, `evidence/02-final-tests.txt`, `evidence/03-mutation-check.txt` |
| Analysis / refactoring report with diagrams and quality comparison | this report §1, §3, §5; `docs/diagrams/` |
| AI evidence appendix | Appendix A |
| ≥ 4 fictional rooms; capacity and equipment filters | §2.1; T11–T15, T18 |
| ≥ 10 executable tests | 24 tests |
