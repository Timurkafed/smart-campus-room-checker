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
