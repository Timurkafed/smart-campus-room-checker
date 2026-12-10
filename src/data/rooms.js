// Fictional room catalog and the fixed demo clock.
// Data only: no rules and no DOM code here.

export const NOW = new Date('2026-11-02T10:00:00');

export const EQUIPMENT = ['projector', 'whiteboard', 'video-conference', 'computers'];

function deepFreeze(obj) {
  Object.values(obj).forEach((v) => {
    if (v && typeof v === 'object') deepFreeze(v);
  });
  return Object.freeze(obj);
}

export const ROOMS = deepFreeze([
  {
    id: 'R301',
    name: 'Room 301',
    capacity: 30,
    equipment: ['projector', 'whiteboard'],
    blocked: false,
    bookings: [
      { start: '2026-11-02T11:00', end: '2026-11-02T12:00' },
      { start: '2026-11-02T14:00', end: '2026-11-02T15:30' },
    ],
  },
  {
    id: 'R105',
    name: 'Study Room 105',
    capacity: 6,
    equipment: ['whiteboard'],
    blocked: false,
    bookings: [{ start: '2026-11-02T12:00', end: '2026-11-02T13:00' }],
  },
  {
    id: 'LAB2',
    name: 'Computer Lab 2',
    capacity: 24,
    equipment: ['projector', 'computers'],
    blocked: false,
    bookings: [{ start: '2026-11-02T10:30', end: '2026-11-02T12:30' }],
  },
  {
    id: 'MR1',
    name: 'Meeting Room 1',
    capacity: 10,
    equipment: ['video-conference', 'whiteboard', 'projector'],
    blocked: false,
    bookings: [],
  },
  {
    id: 'AUD',
    name: 'Main Auditorium',
    capacity: 120,
    equipment: ['projector', 'video-conference'],
    blocked: true, // closed for maintenance
    bookings: [],
  },
]);
