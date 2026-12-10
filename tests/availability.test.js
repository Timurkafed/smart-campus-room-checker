// Regression tests for the original rules AC1–AC5, now on the multi-room catalog.
import { describe, it, expect } from 'vitest';
import { checkAvailability } from '../src/core/availability.js';
import { ROOMS, NOW } from '../src/data/rooms.js';

const D = '2026-11-02T';
const room = (id) => ROOMS.find((r) => r.id === id);
const check = (id, s, e) => checkAvailability(room(id), D + s, D + e, NOW);

describe('AC1 — valid time', () => {
  it('T01 rejects start >= end', () => {
    expect(check('R301', '13:00', '13:00')).toEqual({ available: false, reasonCode: 'END_BEFORE_START' });
    expect(check('R301', '13:00', '12:00').reasonCode).toBe('END_BEFORE_START');
  });
  it('T02 rejects a request in the past', () => {
    expect(check('R301', '08:00', '09:00').reasonCode).toBe('IN_PAST');
  });
  it('T03 rejects empty / malformed input', () => {
    expect(checkAvailability(room('R301'), D, D + '12:00', NOW).reasonCode).toBe('INVALID_INPUT');
  });
  it('T22 a request that starts exactly now is rejected (start must be strictly after now)', () => {
    expect(check('MR1', '10:00', '10:30').reasonCode).toBe('IN_PAST'); // NOW = 10:00
    expect(check('MR1', '10:01', '10:30').available).toBe(true);
  });
});

describe('AC2 — 120-minute maximum (boundary)', () => {
  it('T04 exactly 120 minutes is accepted', () => {
    expect(check('R301', '16:00', '18:00')).toEqual({ available: true, reasonCode: 'AVAILABLE' });
  });
  it('T05 121 minutes is rejected', () => {
    expect(check('R301', '16:00', '18:01').reasonCode).toBe('TOO_LONG');
  });
});

describe('AC3 / F3 — blocked room', () => {
  it('T06 a blocked room is never reported as available, even with no bookings', () => {
    const r = room('AUD');
    expect(r.bookings).toHaveLength(0);
    expect(checkAvailability(r, D + '16:00', D + '17:00', NOW)).toEqual({ available: false, reasonCode: 'ROOM_BLOCKED' });
  });
});

describe('AC4 — overlap rules (boundary)', () => {
  it('T07 touching an existing booking at the end point is allowed', () => {
    expect(check('R301', '12:00', '13:00').available).toBe(true); // booking 11:00–12:00
    expect(check('R301', '13:00', '14:00').available).toBe(true); // booking 14:00–15:30
  });
  it('T08 overlapping by one minute is rejected and names the conflict', () => {
    expect(check('R301', '11:59', '13:00')).toEqual({
      available: false, reasonCode: 'OVERLAP', conflict: { start: D + '11:00', end: D + '12:00' },
    });
  });
  it('T23 touching BEFORE a booking is allowed (10:30–11:00 before 11:00–12:00)', () => {
    expect(check('R301', '10:30', '11:00').available).toBe(true);
  });
  it('T24 containing, inside and identical intervals are all overlaps', () => {
    expect(check('R301', '10:30', '12:30').reasonCode).toBe('OVERLAP'); // contains 11:00–12:00
    expect(check('R301', '11:15', '11:45').reasonCode).toBe('OVERLAP'); // inside
    expect(check('R301', '11:00', '12:00').reasonCode).toBe('OVERLAP'); // identical
  });
});

describe('AC5 — booking data is immutable', () => {
  it('T09 checks do not change any room data, and the catalog is frozen', () => {
    const before = JSON.stringify(ROOMS);
    ROOMS.forEach((r) => check(r.id, '11:30', '12:30'));
    expect(JSON.stringify(ROOMS)).toBe(before);
    expect(Object.isFrozen(room('R301').bookings[0])).toBe(true);
  });
});

describe('Chosen room data is used (F5 at rule level)', () => {
  it('T10 the same time gives different results for different rooms', () => {
    // 11:00–12:00 is booked in Room 301 but free in Meeting Room 1
    expect(check('R301', '11:00', '12:00').available).toBe(false);
    expect(check('MR1', '11:00', '12:00').available).toBe(true);
  });
});

describe('Added after AI review (docs/ai/03, docs/ai/04)', () => {
  it('T26 overlap with the SECOND booking is found (15:00–16:00 vs 14:00–15:30)', () => {
    expect(check('R301', '15:00', '16:00')).toEqual({
      available: false, reasonCode: 'OVERLAP', conflict: { start: D + '14:00', end: D + '15:30' },
    });
  });
  it('T27 the date matters, not only the clock time', () => {
    const r = room('MR1');
    expect(checkAvailability(r, '2026-11-01T16:00', '2026-11-01T17:00', NOW).reasonCode).toBe('IN_PAST'); // yesterday
    expect(checkAvailability(r, '2026-11-03T09:00', '2026-11-03T10:00', NOW).reasonCode).toBe('AVAILABLE'); // tomorrow
    expect(checkAvailability(r, D + '09:30', D + '10:30', NOW).reasonCode).toBe('IN_PAST'); // starts before now
  });
  it('T28 an unfrozen copy of a room is not changed by two checks', () => {
    const copy = structuredClone(room('R301'));
    const before = JSON.stringify(copy);
    checkAvailability(copy, D + '16:00', D + '17:00', NOW);
    expect(checkAvailability(copy, D + '16:00', D + '17:00', NOW).available).toBe(true);
    expect(JSON.stringify(copy)).toBe(before);
  });
  it('T29 broken booking data fails safe: never "available"', () => {
    const broken = { id: 'X', name: 'Broken room', blocked: false, bookings: [{ start: D + '11:00', end: 'oops' }] };
    expect(checkAvailability(broken, D + '11:00', D + '12:00', NOW)).toEqual({ available: false, reasonCode: 'BAD_BOOKING_DATA' });
  });
  it('T30 impossible calendar dates are rejected, not shifted (30 Feb)', () => {
    expect(checkAvailability(room('MR1'), '2027-02-30T10:00', '2027-02-30T11:00', NOW).reasonCode).toBe('INVALID_INPUT');
  });
});
