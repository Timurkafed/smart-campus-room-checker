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
