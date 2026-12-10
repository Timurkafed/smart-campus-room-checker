// Baseline regression tests for AC1–AC5 (one room).
import { describe, it, expect } from 'vitest';
import { checkAvailability } from '../app.js';

const D = '2026-11-02T';

describe('Baseline AC1–AC5', () => {
  it('AC1: rejects start >= end', () => {
    expect(checkAvailability(D + '13:00', D + '13:00').available).toBe(false);
  });
  it('AC1: rejects a request in the past', () => {
    expect(checkAvailability(D + '08:00', D + '09:00').available).toBe(false);
  });
  it('AC2: 120 minutes is allowed, 121 is rejected', () => {
    expect(checkAvailability(D + '16:00', D + '18:00').available).toBe(true);
    expect(checkAvailability(D + '16:00', D + '18:01').available).toBe(false);
  });
  it('AC3: rejects a blocked room', () => {
    const blocked = { name: 'X', blocked: true, bookings: [] };
    expect(checkAvailability(D + '16:00', D + '17:00', blocked).available).toBe(false);
  });
  it('AC4: rejects overlap, allows touching endpoints', () => {
    expect(checkAvailability(D + '11:30', D + '12:30').available).toBe(false);
    expect(checkAvailability(D + '12:00', D + '13:00').available).toBe(true);
  });
  it('AC5: does not change booking data', () => {
    const r = { name: 'Y', blocked: false, bookings: [{ start: D + '11:00', end: D + '12:00' }] };
    const copy = JSON.stringify(r);
    checkAvailability(D + '11:30', D + '12:30', r);
    expect(JSON.stringify(r)).toBe(copy);
  });
});
