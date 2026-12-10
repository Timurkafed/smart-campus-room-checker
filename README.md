# Smart Campus — Room Availability Checker (Assignment #04)

Software Engineering · Assignment #04 · Fedorov Timur · Practice group Tue 09–12

A small web app. A student enters how many people will come and which equipment they need,
picks a room from the matching list and checks if a time is free.
All rooms and bookings are fictional. The "current time" is fixed at **2 Nov 2026, 10:00** so results are repeatable.
No login, no database, no live API.

## Requirements

- Node.js 18 or newer (tested with Node 22.23.5) and npm
- Python 3 (only to serve the page locally) — or any static file server

## Setup

```bash
npm install
```

## Run the app

ES modules do not load from `file://`, so serve the folder:

```bash
npm start            # = python3 -m http.server 8080
# open http://localhost:8080
```

## Run the tests

```bash
npm test             # = vitest run  (24 tests)
npx vitest run --reporter=verbose   # one line per test
```

## Project structure

```
index.html                 page markup + styles
src/data/rooms.js          fictional room catalog (5 rooms) and fixed clock — data only, deep-frozen
src/core/availability.js   time validation + overlap rules (AC1–AC5) — pure functions, return reason codes
src/core/filters.js        capacity + equipment filtering (F1–F2) — pure function
src/ui/messages.js         reason code -> user text (only place with UI wording)
src/ui/app.js              DOM: reads inputs, calls rules, renders list / empty state / result
tests/                     availability (AC), filters (F), ui (jsdom integration)
evidence/                  real test output, mutation check, screenshots
REPORT.md                  analysis, refactoring, testing, quality comparison, reflection, AI appendix
```

## Versions in Git

| Version | Reference |
|---|---|
| Initial (baseline, one room) | tag `baseline` — `git checkout baseline` |
| Final | tag `a04-final` |

## Acceptance criteria kept from the original

AC1 valid time (start < end, not in the past) · AC2 max 120 minutes · AC3 blocked room is unavailable ·
AC4 overlaps rejected, touching endpoints allowed · AC5 booking data never changes · AC6 clear feedback on desktop and mobile.

## New rules

F1 capacity ≥ attendees · F2 room has ALL selected equipment · F3 blocked room never available ·
F4 clear empty state · F5 changing the room refreshes the result.
