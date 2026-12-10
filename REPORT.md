---
title: "Software Engineering - Assignment #04"
subtitle: "KBTU Smart Campus, Room Availability Checker - evolution, refactoring and quality"
author: "Fedorov Timur, Practice group Tue 09-12"
date: "AI assistant: Claude (Anthropic), model Claude Opus 5.5, 10 December 2026"
---

# 0. Short summary

| | Before (`baseline`) | After (`a04-final`) |
|---|---|---|
| What the app does | checks **one** room | **5 rooms**, filter by people and equipment, switch rooms |
| Code structure | 1 file, 83 lines: data + rules + UI mixed | 8 small files: data, rules, filters, messages, format, UI |
| Tests | **6 / 6** pass | **35 / 35** pass |
| Bugs found and fixed | - | **6** (2 old ones + 4 found by AI review of the new version) |
| Do the tests catch bugs? | not checked | **7 / 7** planted bugs caught |
| Design | plain page | KBTU style with "liquid glass" panels, works on mobile |

**How AI was used.** Claude (Opus 5.5) was the main coding assistant. For analysis and review I sent prompts to
**separate Claude sessions** that could only read the code (not change it). The exact prompts and full answers are in
`docs/ai/` and in the file **AI_Evidence_Fedorov_Timur.pdf**. Every AI finding was checked by running code or tests.

**About the starting point.** My original Assignment #03 code was not available, so the starting version was rebuilt
from the Assignment #03 / Practice #06-#08 rules (AC1-AC6). The task allows this ("reconstruct an equivalent minimal version").

# 1. Task #01 - Codebase analysis

## 1.1 What I gave the AI

Not a vague "improve my app", but a context package: a **repository map** (3 files and what they do), the
**acceptance criteria AC1-AC6**, the **new rules F1-F5**, and the **limits** (fictional data, fixed clock,
no database, no full rewrite). I asked for risks with file and line evidence and a plan - **no code**.
Full prompt and answer: `docs/ai/01-baseline-analysis.md`.

## 1.2 Risks found in the old code (and my check of each)

Line numbers are from `git show baseline:app.js`.

| ID | Problem | Evidence | AI said | My check |
|---|---|---|---|---|
| R1 | Success message uses the **global room**, not the room passed in | `app.js:41` `room.name` | yes (B3) | **Confirmed** - asked about "Computer Lab 2", got *"Room 301 is available"* (`evidence/04`) |
| R2 | Start **exactly at "now"** is accepted, but AC1 says *strictly after* | `app.js:25` `start < now` | yes (B2) | **Confirmed** - 10:00-10:30 at 10:00 -> available (`evidence/05`) |
| R3 | **120-minute rule written twice** (rules and UI) + message twice | `app.js:28-29` and `66-69` | yes | **Confirmed** by reading |
| R4 | **Data, rules and UI in one file**; rules return sentences, not codes | whole `app.js` | yes | **Confirmed** |
| R5 | **Hidden default room** - function falls back to Room 301 | `app.js:16` `r = room` | yes | **Confirmed** |
| R6 | **Clock written in 3 places** (code, page text, date input) | `app.js:5`, `index.html:19, 23` | yes | **Confirmed** |
| R7 | Result drawn in **4 copies**; time cut with `slice(11)` twice | `app.js:61,68,74,77`; `38, 52` | partly | **Confirmed** |
| B1 | AI: "test import `../app.js` is broken" | `baseline.test.js:3` | yes | **Unsupported - rejected** (see 1.4) |

## 1.3 Plan (made before editing code)

1. Fix the rules first: one pure module, room passed in, reason codes (R1, R4, R5).
2. One constant for 120 minutes (R3); fix "start = now" (R2).
3. Add room data (5 rooms) and the filter module (F1, F2).
4. One render function, one message file, one clock, one time format (R6, R7).
5. UI: room cards, empty state, refresh on room change (F3-F5).
6. Run `npx vitest run` after every step.

## 1.4 AI suggestions I rejected or changed

**Rejected - B1 "the test import path is wrong".** The AI said `import '../app.js'` points to a file that does not exist.
I checked the real repository: the test is in `tests/`, so `../app.js` is correct, and the 6 tests run and pass
(`evidence/06-ai-finding-B1-check.txt`). The AI was wrong because **I copied the files into one flat folder** for it,
so it saw a different layout. Lesson: wrong context -> wrong answer.

**Changed - "use a `<select>` drop-down for rooms".** I used **room cards** instead, so the student sees seats,
equipment and the BLOCKED label before choosing. The rule part of the suggestion (F5: re-check on change) was kept.

**Changed - "hide blocked rooms".** Blocked rooms **stay in the list with a BLOCKED badge**, and the rule
`checkAvailability()` always returns `ROOM_BLOCKED`. So F3 is protected by the rules, not only by the UI.

# 2. Task #02 - The new feature

## 2.1 Fictional rooms (`src/data/rooms.js`)

| ID | Room | Seats | Equipment | Blocked | Bookings on 2 Nov |
|---|---|---|---|---|---|
| R301 | Room 301 | 30 | projector, whiteboard | no | 11:00-12:00, 14:00-15:30 |
| R105 | Study Room 105 | 6 | whiteboard | no | 12:00-13:00 |
| LAB2 | Computer Lab 2 | 24 | projector, computers | no | 10:30-12:30 |
| MR1 | Meeting Room 1 | 10 | video-conference, whiteboard, projector | no | - |
| AUD | Main Auditorium | 120 | projector, video-conference | **yes** | - |

All data is **deep-frozen**, so no code can change a booking by accident (AC5).

## 2.2 How it works (3 steps on the page)

1. **Requirements** - number of people + equipment pills. The room list updates at once (F1, F2), with a count like *"4 of 5 rooms match"*.
2. **Choose a room** - only matching rooms are shown. If none match: *"No rooms match your requirements..."* (F4).
3. **Choose a time** - the check uses **only this room's bookings**. Changing the room **or the time** re-checks at once (F5).

## 2.3 Screenshots (all in `evidence/screenshots/`)

| # | Scenario | Result on screen |
|---|---|---|
| 00 | old version | one room only |
| 02 | 10 people + projector -> 4 rooms; Room 301, 11:00-12:00 | Unavailable: *overlaps an existing booking 11:00-12:00* |
| 03 | switch to Meeting Room 1 (no button) | Available: *Meeting Room 1 is free at this time* |
| 04 | switch to Main Auditorium | Unavailable: *Main Auditorium is blocked* |
| 05 | 200 people | empty state |
| 06 | start exactly at "now" 10:00 | Unavailable: *Start time must be later than the current time* |
| 07a/b | available, then time changed to a booked slot | result turns red by itself |
| 08 / 09 | phone width 390 px: 121 min / 120 min | red "max 120 minutes" / green "available" |

![Filter + overlap](evidence/screenshots/02-filter-and-overlap.png){width=49%} ![Room switch -> available](evidence/screenshots/03-room-switch-available.png){width=49%}

![Empty state](evidence/screenshots/05-empty-state.png){width=49%} ![Blocked room](evidence/screenshots/04-blocked-room.png){width=49%}

![Mobile: 121 minutes](evidence/screenshots/08-mobile-121-minutes.png){width=32%} ![Mobile: 120 minutes](evidence/screenshots/09-mobile-120-minutes-ok.png){width=32%} ![Starts now](evidence/screenshots/06-starts-now-rejected.png){width=32%}

# 3. Task #03 - Refactoring

## 3.1 Before and after

Diagram sources (Mermaid): `docs/diagrams/before.mmd`, `docs/diagrams/after.mmd`.

**Before** - one file does everything:

![Before](docs/diagrams/before.png){width=50%}

**After** - data, rules, filters and UI are separate:

![After](docs/diagrams/after.png){width=100%}

| File | Job | Uses the page (DOM)? |
|---|---|---|
| `src/data/rooms.js` | rooms, clock, equipment list | no |
| `src/core/availability.js` | AC1-AC5 rules | no |
| `src/core/filters.js` | F1-F2 filter | no |
| `src/ui/messages.js` | reason code -> text | no |
| `src/ui/format.js` | time and date labels | no |
| `src/ui/app.js` | read inputs, draw cards and results | yes |
| `src/ui/main.js` | start the app in the browser | yes |

## 3.2 Design decisions (why)

**D1 - Rules return codes, not sentences.** Example: `{ available: false, reasonCode: 'OVERLAP' }`.
*Why:* tests check exact codes; all wording lives in one file (`messages.js`), so no duplicated messages.
*Cost:* one more file.

**D2 - Rules get everything as parameters (room, time, "now").** No global room, no hidden clock.
*Why:* this removes bug R1 by design, makes F5 correct, and makes tests repeatable.
*Cost:* the UI passes more arguments.

**D3 - No Strategy pattern.** There is only **one** booking policy. The course says to use Strategy only for several
real policies, and a separate AI session agreed (`docs/ai/02-strategy-pattern.md`). Plain functions are enough.

**D4 - Fail safe.** If a room's booking data cannot be read, the room is **never** "available" (`BAD_BOOKING_DATA`).
Dates are parsed strictly: 30 February is rejected, not turned into 2 March.

## 3.3 Behaviour stayed the same

All old checks (AC1-AC5) still pass as tests T01-T09. The old messages for "end before start" and
"max 120 minutes" are the same text. Intended changes: the success message now names the **chosen** room (R1 fixed),
and "start = now" is now rejected (R2 fixed).

# 4. Task #04 - Automated testing

## 4.1 Commands and tools

```bash
npm install
npx vitest run --reporter=verbose     # output saved in evidence/02-final-tests.txt
```

Vitest 3.2.7 + jsdom 26 (simulated browser), Node 22.23.5. Also run on my Windows laptop with **Vitest 5.1.2: 24 / 24 passed**
at that moment (`evidence/screenshots/10-...png`; the suite later grew to 35).

## 4.2 All tests

| ID | Rule | Input -> expected | Result |
|---|---|---|---|
| T01 | AC1 | start = end, start > end -> rejected | Pass |
| T02 | AC1 | 08:00-09:00 (before now) -> rejected | Pass |
| T03 | AC1 | empty start -> invalid input | Pass |
| T04 | AC2 | **exactly 120 min** -> available | Pass |
| T05 | AC2 | **121 min** -> rejected | Pass |
| T06 | AC3/F3 | blocked room, no bookings -> rejected | Pass |
| T07 | AC4 | **touching after** a booking -> available | Pass |
| T08 | AC4 | **1-minute overlap** -> rejected + booking shown | Pass |
| T09 | AC5 | data unchanged, catalog frozen | Pass |
| T10 | F5 | same time: Room 301 busy, Meeting Room 1 free | Pass |
| T11 | F1 | **exact capacity** 6 = 6 -> included | Pass |
| T12 | F1 | **one too many** 7 > 6 -> excluded | Pass |
| T13 | F2 | projector + whiteboard -> only R301, MR1 | Pass |
| T14 | F2 | no equipment -> all 5 rooms | Pass |
| T15 | F4 | 500 people / impossible equipment -> empty list | Pass |
| T16 | input | 0, 2.5, empty attendees -> error | Pass |
| T17 | AC5 | filter does not change data | Pass |
| T18 | UI F1/F2/F4 | real page: list shrinks, empty message appears | Pass |
| T19 | UI F5 | red result -> click other room -> green, no button | Pass |
| T20 | UI AC2/AC3 | blocked message; 121-minute message | Pass |
| T21 | UI AC6 | bad attendees; "Please choose a room first." | Pass |
| T22 | AC1 | **start exactly at now** -> rejected; 10:01 -> available | Pass |
| T23 | AC4 | **touching before** a booking -> available | Pass |
| T24 | AC4 | contains / inside / identical -> overlap | Pass |
| T25 | UI | header clock and date come from "now" (no copies) | Pass |
| T26 | AC4 | overlap with the **second** booking is found | Pass |
| T27 | AC1 | yesterday -> rejected; tomorrow 09:00 -> available | Pass |
| T28 | AC5 | unfrozen copy unchanged after two checks | Pass |
| T29 | fail safe | broken booking data -> never available | Pass |
| T30 | AC1 | 30 February -> invalid, not shifted | Pass |
| T31 | UI AC6 | each error message reaches the page | Pass |
| T32 | UI F3/F5 | green -> blocked room -> red | Pass |
| T33 | UI F4/F5 | filter hides chosen room -> result cleared | Pass |
| T34 | UI | **time edited after a check -> result updates** | Pass |
| T35 | UI | room details show only bookings on the chosen date | Pass |

**Total 35 / 35 passed** - 25 rule tests and 10 UI/integration tests (jsdom with the real `index.html`).
T22-T24 follow the official Practice #07 boundary plan; T26-T35 were added after the AI reviews.

## 4.3 Do the tests catch bugs? (mutation check)

I put one small bug into the code at a time, ran the tests, then restored the code (`evidence/03-mutation-check.txt`).
M1-M3 are the official Practice #07 mutation challenge.

| Planted bug | Tests that failed | Caught |
|---|---|---|
| M1 reject `>= 120` instead of `> 120` | T04, T24 | yes |
| M2 touching = overlap (old BUG-A) | T07, T23, T34 | yes |
| M3 blocked-room check removed | T06, T20, T32 | yes |
| M4 "start = now" accepted again | T22 | yes |
| M5 capacity `>` instead of `>=` | T11, T18 | yes |
| M6 broken-data check removed | T29 | yes |
| M7 no refresh when time is edited | T34, T35 | yes |
| code restored | none - 35 / 35 | - |

## 4.4 Bugs the tests helped me find

1. **"Start = now" accepted** (R2). All first 21 tests passed, but this case from the Practice #07 plan was missing.
   Added T22 -> fixed `start <= now`.
2. **After the AI code review** (`docs/ai/03-code-review.md`) I first wrote tests for its findings. **4 tests failed**
   (`evidence/07-ai-findings-before-fix.txt`) - so the bugs were real:
   - T34: after changing the time, an old green *"Available"* stayed on screen next to a booked slot;
   - T29: a booking with a broken end time made the room *"Available"*;
   - T30: 30 February silently became 2 March;
   - T35: room details showed 2 Nov bookings while 3 Nov was chosen.
   I fixed them one by one; then **35 / 35 passed** (`evidence/08-ai-findings-after-fix.txt`).
3. The first UI test crashed with `ERR_INVALID_URL_SCHEME` (wrong way to read `index.html` in jsdom) -> fixed with `path.resolve`.

# 5. Task #05 - Quality: before vs after

| Measure | Before | After | How measured |
|---|---|---|---|
| Tests passed / total | **6 / 6** | **35 / 35** | `npx vitest run` on each version (`evidence/01`, `evidence/02`) |
| Rules covered by tests | AC1-AC5 | AC1-AC6, F1-F5 | table 4.2 |
| Duplicated logic places | **18** in 5 areas | **5** (one per area) -> **13 removed** | `grep` on old `app.js`/`index.html` vs `src/`: 120-min rule+message 4 -> 1, result drawing 4 -> 1, date parsing 5 -> 1, clock 3 -> 1, time cutting 2 -> 1 |
| Files and jobs | 1 file (83 lines) doing everything | 8 files with one job each (330 lines JS + 140 lines CSS) | `wc -l`, diagram 3.1 |
| Known bugs | 2 (R1, R2), both reproduced | 0 known; 6 fixed in total | `evidence/04, 05, 07, 08` |
| Planted bugs caught | not measured | 7 / 7 | section 4.3 |
| Browser console errors | - | 0 | Playwright run for the screenshots |
| `innerHTML` with text | used | none (only `textContent`) | AI review 03, finding 4 |

**What is still not perfect (limitations)**

1. **One day of data, no real booking.** The app only checks; it cannot save a booking (out of scope).
2. **Fixed clock and local time zone.** A real system needs a server clock and explicit time zones.
3. **No real screen-reader test.** Labels, `role="group"` and a short live "N rooms match" message were added,
   but nobody tested with NVDA/VoiceOver.
4. **"Liquid glass" needs a modern browser.** Old browsers without `backdrop-filter` show plain panels
   (still readable); users who turn off transparency get solid panels.

# 6. Task #06 - AI reflection

I used Claude (Anthropic, model Claude Opus 5.5) in claude.ai as my main coding assistant. It wrote most of the code,
the tests and the first draft of this report from my instructions. I gave it a repository map, the acceptance criteria
AC1-AC6, the new rules F1-F5 and clear limits: fictional data, a fixed clock and no full rewrite. For analysis and
review I opened separate Claude sessions that could only read the code, so the reviewer was not the same "voice"
that wrote it.

The useful suggestions were pure rule functions with reason codes, one clock and one time format, and the code
review. The review found a serious problem: after a time change, an old green "Available" stayed on the screen.
Some answers were wrong or not suitable. The first analysis said my test import was broken, but it only saw a flat
copy of the files. I ran the real tests, and they worked. I also chose room cards instead of the drop-down it
suggested.

I checked things myself by running the tests on my own laptop and opening the page in my browser. I also asked for a
test first for every AI finding, so the finding had to fail before it was fixed.

Tests changed my decisions. Twenty-one green tests still had a bug ("start = now"), so I stopped trusting "all
green" and compared the tests with the course test plan. Planted bugs showed that the final tests catch real mistakes.

Next I would test with a real screen reader and add explicit time zones.

*(about 265 words)*

# Appendix A - AI use record

Full prompts and complete answers: **AI_Evidence_Fedorov_Timur.pdf** (same text as `docs/ai/*.md`).

| # | Tool / date | Prompt (summary) | What I used | Problems found in the answer | My decision | How I verified |
|---|---|---|---|---|---|---|
| 01 | Claude Opus 5.5, separate read-only session, 10 Dec 2026 | Analyse the old code: risks with line evidence + plan, no code | Risks R1-R7, step-by-step plan, "one clock", "one time format" | B1 (import path) wrong - AI saw a flat copy | Accepted R1-R7; **rejected B1**; changed `<select>` -> cards | `evidence/04`, `05`, `06`; tests T22, T25 |
| 02 | same model, separate session | Should I use the Strategy pattern? (only one policy) | "No - keep pure functions" | none | Accepted (decision D3) | matches Practice #09 guidance |
| 03 | same model, separate session (read + run tests only) | Review final code: correctness, security, maintainability, tests | 8 findings: stale result, broken data, 30 Feb, details date, `innerHTML`, a11y, test hook, outdated docs | finding 6 (screen reader) is a guess; not tested | Accepted all 8; for #1 chose **re-check** instead of only clearing | tests T29, T30, T34, T35 **failed first**, pass after fix (`evidence/07`, `08`) |
| 04 | same model, separate session | Which test cases are missing? | 6 cases: second booking, other days, unfrozen copy, UI messages, green -> blocked, filter hides room | none | Accepted all 6 -> T26-T28, T31-T33 | 35 / 35 pass; mutants M3, M6, M7 caught |
| main | Claude Opus 5.5 in claude.ai (this chat) | Build the feature, refactor, tests, screenshots, report | code in `src/`, `tests/`, this report | first UI test crashed; "start = now" missed | fixed both | `evidence/02`, `03`; tests on my laptop (screenshot 10) |

# Appendix B - Deliverables checklist

| Required | Where |
|---|---|
| Source code: initial and final | Git tags `baseline` and `a04-final` in the ZIP (with full history) |
| README with setup, run, test commands | `README.md` |
| Test files and real results | `tests/`, `evidence/01-...`, `02-...`, `03-...`, `07-...`, `08-...` |
| Report with diagrams and quality comparison | this file, sections 1, 3, 5; `docs/diagrams/` |
| AI evidence appendix | Appendix A + `AI_Evidence_Fedorov_Timur.pdf` + `docs/ai/` |
| >= 4 fictional rooms, capacity + equipment filters | 5 rooms (2.1); T11-T15, T18 |
| >= 10 executable tests incl. boundaries + >= 1 UI test | 35 tests, 10 of them UI |
