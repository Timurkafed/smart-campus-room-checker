// New filtering rules F1–F4.
import { describe, it, expect } from 'vitest';
import { filterRooms, validateFilter } from '../src/core/filters.js';
import { ROOMS } from '../src/data/rooms.js';

const ids = (rooms) => rooms.map((r) => r.id);

describe('F1 — capacity (boundary)', () => {
  it('T11 exact capacity matches (6 attendees -> Study Room 105 with 6 seats is included)', () => {
    expect(ids(filterRooms(ROOMS, { attendees: 6 }))).toContain('R105');
  });
  it('T12 one person too many does not match (7 attendees -> Study Room 105 excluded)', () => {
    expect(ids(filterRooms(ROOMS, { attendees: 7 }))).not.toContain('R105');
  });
});

describe('F2 — equipment (ALL items required)', () => {
  it('T13 room must have every selected item', () => {
    expect(ids(filterRooms(ROOMS, { attendees: 1, equipment: ['projector', 'whiteboard'] }))).toEqual(['R301', 'MR1']);
  });
  it('T14 no equipment selected -> only capacity is used', () => {
    expect(filterRooms(ROOMS, { attendees: 1, equipment: [] })).toHaveLength(ROOMS.length);
  });
});

describe('F4 — no match', () => {
  it('T15 impossible requirements return an empty list', () => {
    expect(filterRooms(ROOMS, { attendees: 500 })).toEqual([]);
    expect(filterRooms(ROOMS, { attendees: 1, equipment: ['computers', 'video-conference'] })).toEqual([]);
  });
});

describe('Filter input validation', () => {
  it('T16 attendees must be a whole number >= 1', () => {
    expect(validateFilter({ attendees: 0 })).toBe('INVALID_ATTENDEES');
    expect(validateFilter({ attendees: 2.5 })).toBe('INVALID_ATTENDEES');
    expect(validateFilter({ attendees: NaN })).toBe('INVALID_ATTENDEES');
    expect(validateFilter({ attendees: 3 })).toBeNull();
  });
  it('T17 filtering does not change the catalog', () => {
    const before = JSON.stringify(ROOMS);
    filterRooms(ROOMS, { attendees: 10, equipment: ['projector'] });
    expect(JSON.stringify(ROOMS)).toBe(before);
  });
});
