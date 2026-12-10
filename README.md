# KBTU Smart Campus — Room Availability Checker (Assignment #04)

Software Engineering · Assignment #04 · Fedorov Timur · Practice group Tue 09–12

A small web page. A student says how many people will come and which equipment they need,
picks a room from the matching list and checks if a time is free.
All rooms and bookings are fictional. "Now" is fixed at **Mon, 2 Nov 2026, 10:00**, so results are always the same.
No login, no database, no live API.

## What you need

- Node.js 18 or newer (tested with Node 22.23.5 / Vitest 3.2.7, and on Windows with Vitest 5.1.2)

## Setup

```bash
npm install
```

## Run the app

ES modules do not open from `file://`, so start a small local server:

```bash
npx http-server -p 8080        # any OS (or: npm start, which runs python3 -m http.server 8080)
# then open http://localhost:8080
```

## Run the tests

```bash
npm test                              # 35 tests
npx vitest run --reporter=verbose     # one line per test
```

## Project structure

```
index.html                 page markup
src/ui/styles.css          KBTU "liquid glass" design
src/ui/main.js             browser entry point: calls init()
src/ui/app.js              DOM: inputs, room cards, empty state, result, refresh on room/time change
src/ui/messages.js         reason code -> user text (the only place with UI wording)
src/ui/format.js           time / date display helpers
src/core/availability.js   AC1–AC5 rules: strict date parsing, time checks, overlap, blocked room (pure)
src/core/filters.js        F1–F2: capacity and equipment filter (pure)
src/data/rooms.js          5 fictional rooms (deep-frozen), fixed clock NOW, equipment list
tests/                     availability (18), filters (7), ui (10) — Vitest + jsdom
evidence/                  real test output, mutation check, screenshots
docs/diagrams/             before/after module diagrams (Mermaid source + PNG)
docs/ai/                   4 AI exchanges: exact prompts and full answers
REPORT.md                  the report (also as PDF)
```

## Versions in Git

| Version | How to see it |
|---|---|
| Initial (one room) | `git checkout baseline` |
| Final | `git checkout a04-final` |

`git log --oneline` shows every step in between.

## Rules

Kept from before: AC1 start < end, start strictly after now · AC2 max 120 minutes · AC3 blocked room unavailable ·
AC4 overlap rejected, touching endpoints allowed · AC5 booking data never changes · AC6 clear feedback on desktop and mobile.

New: F1 capacity ≥ attendees · F2 room has ALL chosen equipment · F3 blocked room never available ·
F4 clear message when no room matches · F5 changing the room refreshes the result.
