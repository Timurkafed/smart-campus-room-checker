// Booking and availability rules (AC1–AC5). Pure functions: no DOM, no global room.
// Results use reason codes; the UI turns codes into text (src/ui/messages.js).

export const MAX_MINUTES = 120;

const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/**
 * Strict parser for "YYYY-MM-DDTHH:MM" (local time).
 * Returns null for anything else, including impossible dates like 30 Feb (no silent shifting).
 */
export function toDate(value) {
  const m = DATE_TIME.exec(String(value));
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  const date = new Date(y, mo - 1, d, h, mi);
  const sameParts = date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d
    && date.getHours() === h && date.getMinutes() === mi;
  return sameParts ? date : null;
}

/** Checks the requested time only. Returns a reason code, or null when the time is valid. */
export function validateTime(startStr, endStr, now) {
  const start = toDate(startStr);
  const end = toDate(endStr);
  if (!start || !end) return 'INVALID_INPUT';
  if (start >= end) return 'END_BEFORE_START';
  if (start <= now) return 'IN_PAST'; // AC1: start must be strictly after now
  if ((end - start) / 60000 > MAX_MINUTES) return 'TOO_LONG';
  return null;
}

/** Half-open intervals: touching at an endpoint is NOT an overlap (AC4). */
export function overlaps(start, end, booking) {
  return start < toDate(booking.end) && end > toDate(booking.start);
}

const isBroken = (booking) => !toDate(booking.start) || !toDate(booking.end);

/**
 * Availability of ONE chosen room. Reads only that room's bookings and never changes them (AC5).
 * Fails safe: if any booking of the room cannot be read, the room is never reported as available.
 * @returns {{available: boolean, reasonCode: string, conflict?: {start: string, end: string}}}
 */
export function checkAvailability(room, startStr, endStr, now) {
  const timeError = validateTime(startStr, endStr, now);
  if (timeError) return { available: false, reasonCode: timeError };
  if (room.blocked) return { available: false, reasonCode: 'ROOM_BLOCKED' };
  if (room.bookings.some(isBroken)) return { available: false, reasonCode: 'BAD_BOOKING_DATA' };

  const start = toDate(startStr);
  const end = toDate(endStr);
  const conflict = room.bookings.find((b) => overlaps(start, end, b));
  if (conflict) {
    return { available: false, reasonCode: 'OVERLAP', conflict: { start: conflict.start, end: conflict.end } };
  }
  return { available: true, reasonCode: 'AVAILABLE' };
}
