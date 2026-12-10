// Smart Campus Room Availability Checker — BASELINE (one room)
// Reconstructed minimal version of the Assignment #03 / Practice #06-#08 prototype.
// Everything lives in this one file: data, rules and UI.

const NOW = new Date('2026-11-02T10:00:00'); // fixed "current time" for the demo

const room = {
  name: 'Room 301',
  blocked: false,
  bookings: [
    { start: '2026-11-02T11:00', end: '2026-11-02T12:00' },
    { start: '2026-11-02T14:00', end: '2026-11-02T15:30' },
  ],
};

export function checkAvailability(startStr, endStr, r = room, now = NOW) {
  const start = new Date(startStr);
  const end = new Date(endStr);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return { available: false, reason: 'Please enter a valid start and end time.' };
  }
  if (start >= end) {
    return { available: false, reason: 'End time must be after start time.' };
  }
  if (start < now) {
    return { available: false, reason: 'You cannot book a time in the past.' };
  }
  if ((end - start) / 60000 > 120) {
    return { available: false, reason: 'Maximum booking length is 120 minutes.' };
  }
  if (r.blocked) {
    return { available: false, reason: r.name + ' is blocked and cannot be booked.' };
  }
  for (const b of r.bookings) {
    const bs = new Date(b.start);
    const be = new Date(b.end);
    if (start < be && end > bs) {
      return { available: false, reason: 'Overlaps with an existing booking ' + b.start.slice(11) + '–' + b.end.slice(11) + '.' };
    }
  }
  return { available: true, reason: room.name + ' is available.' };
}

function init() {
  const form = document.getElementById('form');
  const out = document.getElementById('result');
  document.getElementById('room-name').textContent = room.name;
  const list = document.getElementById('bookings');
  list.innerHTML = '';
  for (const b of room.bookings) {
    const li = document.createElement('li');
    li.textContent = b.start.slice(11) + ' – ' + b.end.slice(11);
    list.appendChild(li);
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const date = document.getElementById('date').value;
    const s = document.getElementById('start').value;
    const en = document.getElementById('end').value;
    if (!date || !s || !en) {
      out.className = 'result error';
      out.textContent = 'Please fill in date, start and end time.';
      return;
    }
    // duplicated check: UI also validates the duration itself
    const mins = (new Date(date + 'T' + en) - new Date(date + 'T' + s)) / 60000;
    if (mins > 120) {
      out.className = 'result error';
      out.textContent = 'Maximum booking length is 120 minutes.';
      return;
    }
    const res = checkAvailability(date + 'T' + s, date + 'T' + en);
    if (res.available) {
      out.className = 'result ok';
      out.textContent = 'Available — ' + res.reason;
    } else {
      out.className = 'result error';
      out.textContent = 'Unavailable — ' + res.reason;
    }
  });
}

if (typeof document !== 'undefined' && document.getElementById('form')) init();
