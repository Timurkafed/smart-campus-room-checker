// Room filtering rules F1–F2. Pure function: returns a new array, never changes the catalog.

/** Returns a reason code for invalid filter input, or null when the input is valid. */
export function validateFilter({ attendees }) {
  if (!Number.isInteger(attendees) || attendees < 1) return 'INVALID_ATTENDEES';
  return null;
}

/**
 * F1: capacity >= attendees. F2: room has ALL required equipment.
 * Blocked rooms stay in the list (so the student sees why) but can never be available (F3,
 * enforced in checkAvailability).
 */
export function filterRooms(rooms, { attendees, equipment = [] }) {
  return rooms.filter(
    (room) => room.capacity >= attendees && equipment.every((item) => room.equipment.includes(item)),
  );
}
