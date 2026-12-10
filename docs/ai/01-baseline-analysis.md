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
