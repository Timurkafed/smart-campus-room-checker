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
