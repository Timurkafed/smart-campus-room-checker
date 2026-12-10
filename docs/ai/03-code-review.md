# AI exchange 03 - Read-only code review of the final version (Task #01 / #05)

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
