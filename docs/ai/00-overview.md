---
title: "AI Evidence — Assignment #04"
subtitle: "Exact prompts and complete, unedited answers"
author: "Fedorov Timur · Practice group Tue 09–12"
date: "Claude (Anthropic), model Claude Opus 5.5 · 10 December 2026"
---

# How this evidence was produced

- **Main assistant:** Claude Opus 5.5 in claude.ai wrote the code, tests and report draft from my instructions.
- **Separate review sessions:** for each prompt below I opened a **new Claude session** that could only **read**
  the project (exchange 03 could also run the tests). None of them could change files.
- **Answers are copied in full, without edits.** My decision and verification for each answer are in the table below
  and in Appendix A of the report.

| # | Topic | My decision | Verification |
|---|---|---|---|
| 01 | Analysis of the old code | R1–R7 accepted; **B1 rejected** (AI saw a flat copy of files); `<select>` changed to cards | `evidence/04`, `05`, `06`; T22, T25 |
| 02 | Strategy pattern? | Accepted "no Strategy" (decision D3) | matches Practice #09 rule |
| 03 | Code review of the final version | All 8 findings accepted; 4 bugs confirmed by failing tests first | `evidence/07` (4 fail) → `evidence/08` (35/35) |
| 04 | Missing test cases | All 6 added (T26–T28, T31–T33) | 35/35; mutants caught |


<div style="page-break-after: always"></div>

# AI exchange 01 — Codebase analysis of the baseline (Task #01)

- **Tool / model:** Claude (Anthropic), Claude Opus 5.5, run as a separate assistant session with read-only file access
- **Date:** 10 December 2026
- **Files given to the assistant:** baseline `app.js`, `index.html`, `baseline.test.js` (copied into one folder `ai-review/baseline/`)

## Prompt (exact text)

```
I am extending a small web app: "Smart Campus Room Availability Checker". Before I change anything, help me analyse the current code.

REPOSITORY MAP (current version)
- /home/claude/ai-review/baseline/index.html — page: room name, booking list, date/start/end form, result box
- /home/claude/ai-review/baseline/app.js — 83 lines: one room's data + checkAvailability() + DOM init/submit handler
- /home/claude/ai-review/baseline/baseline.test.js — 6 Vitest tests for AC1–AC5
- test command: npx vitest run

ACCEPTANCE CRITERIA (must stay true)
AC1 reject start >= end; start must be strictly after the current time
AC2 max 120 minutes (exactly 120 allowed)
AC3 reject a blocked room
AC4 reject overlap with an existing booking; touching endpoints are allowed
AC5 do not change booking data
AC6 clear feedback on desktop and mobile

NEW REQUIREMENTS I must add
- a catalog of at least 4 fictional rooms (id, name, capacity, equipment list, blocked status, own bookings)
- F1 capacity >= attendees; F2 room has ALL selected equipment; F3 blocked room never reported available;
  F4 clear empty state when no room matches; F5 changing the selected room refreshes the result
- availability must use the chosen room's bookings, not another room's data

CONSTRAINTS
fictional data only, fixed clock 2026-11-02 10:00, no login/database/live API, no full rewrite.

TASK
1. List at least three maintainability risks (and any correctness bugs) with file name + line numbers as evidence.
2. Propose a short prioritized improvement plan (small steps) before any code is edited.
3. Do NOT write the new code. Do not edit files.
```

## Response (complete, unedited)

# Analysis: Smart Campus Room Availability Checker (baseline)

I only read the 3 files. I did not edit anything and I did not run the tests. `npx vitest run` could download packages and write cache files, so I checked the tests by reading them instead.

## 1. Correctness bugs (fix these first)

| # | File : line | Problem | Why it matters |
|---|---|---|---|
| B1 | `baseline.test.js:3` | `import { checkAvailability } from '../app.js'` points one folder up, to `/home/claude/ai-review/app.js`. That file does not exist; `app.js` is in the same folder as the test. | It looks like the test file cannot load, so `npx vitest run` would fail before any of the 6 tests run. Without working tests you cannot safely change the code. The fix is probably `'./app.js'`, but please confirm by running the tests once. |
| B2 | `app.js:25` | `if (start < now)` lets `start == now` through. | This breaks AC1, which says start must be *strictly after* the current time. A request starting at 2026-11-02 10:00 is accepted now. It should be `start <= now`. No test checks this boundary (`baseline.test.js:11-12` only tests 08:00). |
| B3 | `app.js:41` | The success message uses the global `room.name`, not the parameter `r.name`. | Once you have more rooms, a free room "Lab B" will show the message "Room 301 is available." This is the exact "uses another room's data" problem your new requirement warns about. The tests do not catch it because they only check `.available`, never `.reason`. |

## 2. Maintainability risks

1. **Hidden default room.** In `app.js:16`, `checkAvailability(startStr, endStr, r = room, now = NOW)` falls back to Room 301 if the caller forgets to pass a room. `app.js:72` already relies on this. With a catalog, a missing argument would quietly check the wrong room's bookings instead of failing.
2. **Data, rules and UI in one file.** `app.js:3` says so itself. The room data (`app.js:7-14`), the business rules (`16-42`) and the DOM code (`44-83`) are mixed together. The catalog and filters F1/F2 would make this file much bigger and harder to test.
3. **The duration rule is written twice.** `app.js:65-71` checks the 120-minute limit again in the UI, and the comment at line 65 says so. The real rule is at `app.js:28-30`. If someone changes one copy, AC2 can behave differently in the UI and in the tests. The UI copy also runs before the "start >= end" and "past" checks, so the messages can come in a different order than in the core function.
4. **The booking list is drawn only once.** `app.js:47-54` builds the room name and booking list inside `init()`, with no reusable function. F5 (changing the room refreshes the result) needs this to be a function like `renderRoom(room)` that you can call again.
5. **The tests depend on hidden fixture data.** `baseline.test.js:15-16` and `23-24` (AC2 and AC4) pass no room, so they silently use Room 301's bookings from `app.js:10-13`. When `room` becomes a catalog, these tests will break or test the wrong room. The AC3 and AC5 tests (`19`, `27`) already do it the right way: they pass their own room object.
6. **The fixed clock is written in 3 places.** It is `NOW` in `app.js:5`, plain text in `index.html:19` ("Today is 2 Nov 2026, 10:00") and the date input default in `index.html:23`. If you change one, the page and the logic will disagree.
7. **Time formatting depends on the string format.** `b.start.slice(11)` appears in `app.js:38` and `app.js:52`. It assumes every booking string is exactly `YYYY-MM-DDTHH:MM`. A small `formatTime()` helper would remove the duplicate.
8. **No inputs or states for the new features.** `index.html:22-27` has no room selector, attendees field or equipment checkboxes. The result box at `index.html:28` starts empty, so there is no empty-state message (F4). The good news for AC6: the viewport meta (`index.html:5`), full-width inputs (`index.html:10`), `aria-live` on the result and the text prefixes "Available / Unavailable" (`app.js:75,78`, so the result does not rely on colour alone) are all fine. Keep them.

## 3. Step-by-step plan (before writing new code)

Small steps. Run `npx vitest run` after every step.

1. **Make the safety net work.** Fix the import path (B1) and run the tests. All 6 should pass. If any fail, stop and find out why first.
2. **Add tests that show the bugs.** Add a test that start == 10:00 is rejected (B2), and one that the success reason contains the name of the room you passed in (B3). Change the AC2 and AC4 tests to pass an explicit room object. These new tests should fail at this point.
3. **Fix the bugs with minimal changes.** Change `app.js:25` to `<=` and `app.js:41` to `r.name`. Remove the default `r = room` and pass the room explicitly at `app.js:72`. All tests should be green.
4. **Remove the duplicate UI check.** Delete `app.js:65-71` so AC2 lives only in `checkAvailability`.
5. **Move the data out of `app.js`.** Create a small data module with at least 4 fictional rooms: `id`, `name`, `capacity`, `equipment[]`, `blocked`, `bookings[]`. Keep Room 301 with the same bookings so the old tests keep their meaning, and include at least one blocked room. Add `getRoomById(id)`.
6. **Add small, pure rule functions with tests.** One checks capacity >= attendees (F1, including the "exactly equal" case). One checks that the room has every selected equipment item (F2, "all", not "any"). Keep the blocked check inside `checkAvailability` so no path can report a blocked room as available (F3). Also add a test that each room's check uses only its own bookings, and that the catalog is unchanged afterwards (AC5: never sort or modify bookings in place).
7. **Split the UI into functions.** Create `renderRoom(room)` (name and booking list) and `renderResult(result)`. Add a room `<select>`, an attendees input and equipment checkboxes. On `change` of the select, call `renderRoom` and re-check (F5). When no room matches, show a clear empty-state message (F4).
8. **Use one clock.** Build the "Today is…" text and the default date from `NOW`, so it is not written in `index.html` again.
9. **Final check.** Run all tests (AC1–AC5 and F1–F5). Then check the page by hand at about 360 px width and on desktop for AC6.

This order keeps every change small and testable, fixes the existing bugs before you add features, and avoids a full rewrite.

<div style="page-break-after: always"></div>

# AI exchange 02 — Should I use the Strategy pattern? (Task #01 / #03)

- **Tool / model:** Claude (Anthropic), Claude Opus 5.5, separate assistant session, read-only file access
- **Date:** 10 December 2026

## Prompt (exact text)

```
Should I use the Strategy pattern for the availability rules in my room booking checker?

Code: /home/claude/a04/src/core/availability.js (rules) and /home/claude/a04/src/core/filters.js (room filtering).
Context: there is only ONE booking policy (start strictly after now, max 120 minutes, blocked room rejected, no overlap; touching endpoints allowed). No other policies are planned in this assignment. Our course guidance says: use Strategy ONLY if there are multiple real policies; avoid unnecessary class hierarchies.

Answer briefly: pros, cons, and a clear recommendation for this code. Do not rewrite the code.
```

## Response (complete, unedited)

## Short answer: no, don't use Strategy here

I read `src/core/availability.js` and `src/core/filters.js`. Your code is already small and clean, with no classes: pure functions (`validateTime`, `overlaps`, `checkAvailability`, `filterRooms`) that return reason codes. For one fixed policy, that is the right design.

### Pros of Strategy (in general)
- It is easy to add a second policy later, for example "staff can book 240 minutes", without changing `checkAvailability`.
- Each policy could be tested on its own.
- It shows you know a design pattern, which looks nice in a report.

### Cons of Strategy (for this code)
- **You have only one real policy.** Your course guidance says to use Strategy only when there are several real policies. Adding it would break that rule.
- **You would add classes or interfaces that do nothing useful,** like `BookingPolicy` and `DefaultBookingPolicy`. That is the "unnecessary class hierarchy" the guidance warns about.
- **The code gets harder to read.** Now the 4 rules sit together in about 10 lines (`validateTime` + `checkAvailability`). With Strategy, the reader has to jump between files to find them.
- **The rules depend on each other and run in a fixed order:** time check, then blocked room, then overlap. Splitting them into exchangeable strategies doesn't fit that order well.
- **It's YAGNI** ("You Aren't Gonna Need It"): you would build for a future that your assignment says will not come.
- **Your tests would not get better.** The pure functions are already easy to test with a fixed `now`.

### Recommendation
**Keep the current design. Do not add Strategy.** This applies to `filters.js` too. F1 and F2 are simple conditions, not different policies.

What you already have is enough:
- Rules are separated into small, named functions.
- The limit is one named constant (`MAX_MINUTES = 120`), not a magic number.
- `now` is passed in as a parameter, so tests are deterministic.
- Overlap uses half-open intervals, so touching endpoints are allowed (AC4).

**For your report, one sentence like this is enough:**
"We considered the Strategy pattern but did not use it, because there is only one booking policy. Pure functions keep the rules simple and easy to test. If a second real policy appears, we can pass the policy values (for example `maxMinutes`) as a parameter, without a class hierarchy."

That sentence shows you know the pattern and also when *not* to use it. That is usually what the instructor wants to see.

<div style="page-break-after: always"></div>

# AI exchange 03 — Read-only code review of the final version (Task #01 / #05)

- **Tool / model:** Claude (Anthropic), Claude Opus 5.5, separate assistant session; allowed to read files and run the tests, not allowed to edit
- **Date:** 10 December 2026

## Prompt (exact text)

```
Please review my refactored Smart Campus Room Availability Checker. Do not change any files — review only.

REPOSITORY MAP (/home/claude/a04)
- index.html, src/ui/styles.css — page and styles
- src/data/rooms.js — 5 fictional rooms (deep-frozen), fixed clock NOW, equipment list
- src/core/availability.js — validateTime, overlaps, checkAvailability (AC1–AC5), returns reason codes
- src/core/filters.js — validateFilter, filterRooms (F1, F2)
- src/ui/messages.js — reason code -> text; src/ui/format.js — time formatting helpers
- src/ui/app.js — DOM: filters, room cards, result, refresh on room change
- tests/*.test.js — Vitest + jsdom; run with: npx vitest run
- README.md

ACCEPTANCE CRITERIA
AC1 start < end, start strictly after now · AC2 max 120 min (120 allowed) · AC3 blocked room unavailable ·
AC4 overlap rejected, touching endpoints allowed · AC5 booking data never changes · AC6 clear feedback desktop+mobile
F1 capacity >= attendees · F2 room has ALL selected equipment · F3 blocked never available · F4 empty state · F5 changing room refreshes result

Review for correctness, security (e.g. XSS / unsafe HTML), maintainability, test quality and failure handling.
For each finding give: ID, category, severity (high/medium/low), file:line evidence, why it matters, and a minimal suggested fix.
Say clearly if something is only a guess. Give at most 8 findings, most important first.
```

## Response (complete, unedited)

# Code review: Smart Campus Room Availability Checker (A04)

I only read files and ran read-only commands. I changed no files.

**How I checked**
- `npx vitest run` passes: 3 files, **25 tests**.
- I also ran small `node -e` checks in memory, using jsdom and your real modules, to confirm findings 1, 2 and 3. These checks wrote no files.

**What is good:** the core is pure and uses reason codes. All UI text lives in one place (`messages.js`). Room data reaches the page only through `textContent`. The catalog is deep-frozen. The boundary tests are strong: 120 vs 121 minutes, touching endpoints before and after, start exactly at "now", and exact capacity.

---

### 1. The result goes stale when you change the date or time
- **Category:** Correctness / AC6 feedback · **Severity: high** (confirmed)
- **Evidence:** `src/ui/app.js:139-148`. Results refresh only on a filter `input`, a room `change` or a form `submit`. Nothing listens to `#date`, `#start` or `#end`.
- **What I saw:** I chose Room 301 at 12:00–13:00 and got "Available". Then I changed the time to 11:00–12:00, which is booked. The page still showed **"Available — Room 301 is free at this time."** with the green style.
- **Why it matters:** the user sees a wrong "Available" next to a time that is booked. That breaks the main promise of the app.
- **Fix:** add `$('form', doc).addEventListener('input', () => clearResult(doc));`. You could also re-run `runCheck` when `hasTime(doc)` and a room is selected. Add a UI test for "edit time after a check".

### 2. Bad booking data makes a room show as available
- **Category:** Failure handling · **Severity: medium** (confirmed)
- **Evidence:** `src/core/availability.js:6-9`, `:23-25`. `overlaps()` calls `toDate(booking.end)`, which returns `null` for a bad string. Then `start < null` is `false`, so there is "no overlap".
- **What I saw:** a room with booking `{start:'2026-11-02T11:00', end:'oops'}` returned `{available:true}` for 11:00–12:00.
- **A second problem:** `toDate` is too lenient. `new Date('2026-02-30T10:00')` quietly becomes 2 March.
- **Why it matters:** when the data is broken, the app should fail safe (say unavailable or show an error), not say "Available". This matters when you swap the fixed data for a real API later.
- **Fix:**
  - In `overlaps`, if either booking date is `null`, treat it as a conflict or throw.
  - Make `toDate` strict: check the string with `/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/` and that the parts match after parsing.
  - Add one test with a malformed booking.

### 3. The room details ignore the selected date
- **Category:** Correctness / AC6 · **Severity: medium**
- **Evidence:** `src/ui/app.js:45-55` shows every booking with `hhmm()`, which drops the date (`src/ui/format.js:6`). The "No bookings today" text at `:54` is also fixed.
- **What I saw:** with date 2026-11-03, Room 301 says "Available" for 11:00–12:00. The details box under it still lists "11:00 – 12:00" as an existing booking. Both are true, but the user sees two messages that seem to disagree.
- **Fix:** only list bookings whose date matches the selected `#date`. Put the date in the heading, for example "Room 301 — bookings on 3 Nov". Re-render the details when the date changes.

### 4. `innerHTML` is used with interpolated text
- **Category:** Security (hardening) · **Severity: low**
- **Evidence:** `src/ui/app.js:106` (`` `<p class="empty">${messageFor(...)}</p>` ``) and `:113`.
- **Why it matters:** this is **not exploitable today**, because the text is fixed. But `messageFor` also builds strings from `room.name` (`messages.js:7, 9`). If someone later sends a room message through this path with data from an API, it becomes an XSS hole. It also breaks your own "textContent only" pattern.
- **Fix:** `list.replaceChildren(el(doc, 'p', 'empty', text))`. Use `box.replaceChildren()` instead of `innerHTML = ''` (lines 42, 43, 102).

### 5. Tests miss important UI branches
- **Category:** Test quality · **Severity: medium**
- **Evidence:**
  - No test selects a room and then changes the filter so that the room is removed. The "clear result" branch (`app.js:119`) is never run by a test. I found this by reading the tests, not by running a mutation.
  - No test edits the time after a check (finding 1).
  - No test uses malformed data (finding 2).
  - The UI tests only send `input` events to checkboxes. Real browsers send `change` too, so this is fine for now.
- **Why it matters:** your mutation evidence covers only core rules. Bugs 1–3 all live in the UI layer and every test still passes.
- **Fix:** add three tests:
  - (a) select R301, then set attendees to 40, and expect `#result` to be empty;
  - (b) a check, then a time edit, and expect the result to be cleared or updated;
  - (c) a malformed booking that is not available.

### 6. Accessibility of live regions and groups
- **Category:** Maintainability / AC6 (accessibility) · **Severity: low**
- **Evidence:**
  - `index.html:35` puts `aria-live="polite"` on `#rooms`, and the whole list is rebuilt on every keystroke in the attendees field (`app.js:139`). A screen reader may read the full list again and again. This is likely, but I did not test it with a real screen reader.
  - `index.html:30` uses `aria-label` on a plain `<div>` with no role, so many screen readers ignore the label.
- **Fix:**
  - Remove `aria-live` from `#rooms` and announce only a short count, such as "3 rooms match", in a small live element.
  - Use `<fieldset><legend>Equipment you need</legend>…` or `role="group"`.

### 7. Test-only hook and fragile date formatting in production code
- **Category:** Maintainability · **Severity: low**
- **Evidence:**
  - `src/ui/app.js:152` checks `globalThis.__TEST__`, so production code knows about the tests.
  - `src/ui/format.js:13-14` builds "Tue, 1 Dec 2026" by patching `toLocaleDateString('en-GB')` output with a regex and `.replace(',,', ',')`. The result depends on the ICU and browser version. It works in Node 22. Other browsers may differ; this is a guess I did not test.
- **Fix:**
  - Move auto-start into a tiny `src/ui/main.js` (`import { init } from './app.js'; init();`) and load that from `index.html`. Then `app.js` has no side effects and needs no flag.
  - Build the label from arrays of day and month names, or use `Intl.DateTimeFormat#formatToParts`.

### 8. The docs and evidence are out of date
- **Category:** Maintainability (docs) · **Severity: low**
- **Evidence:**
  - `README.md:33` says "24 tests", but there are 25 (T25 was added).
  - `evidence/03-mutation-check.txt` shows `(24)` everywhere, so it was not run again after T25.
  - `README.md:40` says "index.html — page markup + styles", but the styles are in `src/ui/styles.css`.
  - The project structure list leaves out `src/ui/format.js`.
- **Why it matters:** a grader compares the README and evidence with the real code.
- **Fix:** update the README count and structure, then re-run the mutation check and the final test output in `evidence/`.

---

**Fix first:** #1 (a wrong "Available" is on screen right now), then #2, then add the tests in #5 so these bugs stay fixed.

<div style="page-break-after: always"></div>

# AI exchange 04 — Missing test cases (Task #04)

- **Tool / model:** Claude (Anthropic), Claude Opus 5.5, separate assistant session, read-only file access
- **Date:** 10 December 2026

## Prompt (exact text)

```
Here are my test files: /home/claude/a04/tests/availability.test.js, /home/claude/a04/tests/filters.test.js, /home/claude/a04/tests/ui.test.js.
The code under test is in /home/claude/a04/src/ (data/rooms.js, core/availability.js, core/filters.js, ui/app.js, ui/messages.js).

Rules: AC1 start < end and start strictly after now (now = 2026-11-02 10:00) · AC2 max 120 minutes, exactly 120 allowed · AC3 blocked room unavailable · AC4 overlap rejected, touching endpoints allowed · AC5 booking data never changes · AC6 clear feedback.
New rules: F1 capacity >= attendees · F2 room has ALL selected equipment · F3 blocked never available · F4 empty state when no room matches · F5 changing the selected room refreshes the result.

Are there missing test cases for these rules? List ONLY cases that are not already covered, with the exact input and the expected result, and say which rule each one protects. Keep it to the most valuable cases (max 6). Do not write the test code.
```

## Response (complete, unedited)

## Missing test cases (top 6)

Your tests already cover most of the main boundaries: start = now, 120 vs 121 minutes, touching endpoints on both sides, 6 vs 7 attendees, ALL vs ANY equipment, the empty state, and switching from R301 to MR1. The cases below are **not** covered yet. I ran each one against your current code (read-only) and the expected results below match what the code does now. Each test would fail if a future change broke the rule.

| # | Rule | Input | Expected result | Why it matters |
|---|------|-------|-----------------|----------------|
| 1 | **AC4** | Room **R301**, 2026-11-02 **15:00–16:00** (overlaps the **second** booking, 14:00–15:30) | `available: false`, `reasonCode: 'OVERLAP'`, `conflict: { start: '2026-11-02T14:00', end: '2026-11-02T15:30' }`. In the UI the message is "Unavailable — overlaps an existing booking 14:00–15:30." | Every overlap test now uses the first booking (11:00–12:00). If the code checked only `bookings[0]`, all your tests would still pass. |
| 2 | **AC1** | Room **MR1**: (a) **2026-11-01** 16:00–17:00 (yesterday, but later clock time than now); (b) **2026-11-03** 09:00–10:00 (tomorrow, but earlier clock time than now); (c) 2026-11-02 **09:30–10:30** (starts before now, ends after now) | (a) `IN_PAST`, (b) `AVAILABLE`, (c) `IN_PAST` | All your AC1 tests use the same day. A bug that compares only "HH:MM" and ignores the date would not be caught. Case (c) checks that the **start** time is compared with now, not the end time. |
| 3 | **AC5** | Make an **unfrozen copy** of R301 (`structuredClone`). Call `checkAvailability` on it twice with 16:00–17:00. | Both calls return `AVAILABLE`, and the copy is exactly the same as before (same bookings, same length). | T09 uses the frozen catalog, so it only shows that the data *is frozen*, not that the function *does not try* to change it. This test catches a "checking also books the room" bug. |
| 4 | **AC6** | UI, room **MR1**, click Check with: (a) start 13:00, end 12:00; (b) start 09:00, end 09:30; (c) start 16:00, end empty | Result class `result error`, with this text: (a) "End time must be after start time." (b) "Start time must be later than the current time." (c) "Please fill in a valid date, start and end time." | These three messages are never checked in the UI. If someone mixed up two messages in `messages.js`, no test would fail. |
| 5 | **F3 + F5** | UI: start 16:00, end 17:00 → select **MR1** (green "Available") → then select **AUD** (no button click) | Class changes to `result error`, text is "Unavailable — Main Auditorium is blocked and cannot be booked." | T19 switches only from a red result to a green one. This test checks the other direction (green to red) and checks that an old "Available" message never stays on a blocked room. |
| 6 | **F4 + F5** | UI: start 16:00, end 17:00 → select **MR1** ("Available") → set attendees to **11** → then set attendees to **200** | After 11: rooms shown are R301, LAB2, AUD; **no room is selected**; `#result` is **empty** (class `result`). After 200: empty-state text "No rooms match…" is shown and `#result` is still empty. | When the filter removes the selected room, the old "Available" message must go away (`clearResult` in `renderRooms`). No test checks this, so a stale green result next to an empty list would not be caught. |

### Not included (lower value)
- The room-details panel ("existing bookings" / "No bookings today") is never tested. It is only display text, so it has lower priority.
- When two rules break at the same time (for example 08:00–11:00 is in the past **and** too long), the code returns `IN_PAST` first. Your rules do not say which message should win, so I did not count this as a missing case.
