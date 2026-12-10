// UI presentation: reads the form, calls the pure rules, renders results.
import { ROOMS, NOW, EQUIPMENT } from '../data/rooms.js';
import { checkAvailability } from '../core/availability.js';
import { filterRooms, validateFilter } from '../core/filters.js';
import { messageFor } from './messages.js';
import { hhmm, isoDate, clockLabel, dayLabel } from './format.js';

const $ = (id, doc) => doc.getElementById(id);

/** One shared render function for every result (replaces 4 duplicated branches in the baseline). */
function showResult(doc, kind, text) {
  const out = $('result', doc);
  out.className = `result ${kind}`;
  out.textContent = text;
}

function clearResult(doc) {
  const out = $('result', doc);
  out.className = 'result';
  out.textContent = '';
}

function readFilter(doc) {
  const raw = $('attendees', doc).value.trim();
  return {
    attendees: raw === '' ? NaN : Number(raw),
    equipment: [...doc.querySelectorAll('input[name="equipment"]:checked')].map((el) => el.value),
  };
}

function selectedRoom(doc, rooms) {
  const checked = doc.querySelector('input[name="room"]:checked');
  return checked ? rooms.find((r) => r.id === checked.value) : undefined;
}

function hasTime(doc) {
  return ['date', 'start', 'end'].every((id) => $(id, doc).value !== '');
}

const el = (doc, tag, className, text) => {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

/** Bookings of the chosen room on the selected date only (AI review 03, finding 3). */
function renderRoomDetails(doc, room) {
  const box = $('room-details', doc);
  if (!room) { box.replaceChildren(); return; }
  const date = $('date', doc).value;
  const sameDay = room.bookings.filter((b) => b.start.startsWith(`${date}T`));
  const ul = el(doc, 'ul');
  sameDay.forEach((b) => ul.append(el(doc, 'li', '', `${hhmm(b.start)} – ${hhmm(b.end)}`)));
  if (sameDay.length === 0) ul.append(el(doc, 'li', '', 'No bookings on this day'));
  box.replaceChildren(el(doc, 'h3', '', `${room.name} — bookings on ${date ? dayLabel(date) : 'this day'}`), ul);
}

/** One selectable room card: name, equipment chips, seats, BLOCKED badge. */
function roomCard(doc, room, checked) {
  const label = el(doc, 'label', room.blocked ? 'room blocked' : 'room');
  const input = el(doc, 'input');
  input.type = 'radio';
  input.name = 'room';
  input.value = room.id;
  input.checked = checked;
  input.setAttribute('aria-label', `${room.name}, ${room.capacity} seats${room.blocked ? ', blocked' : ''}`);

  const card = el(doc, 'span', 'card');
  const left = el(doc, 'span');
  left.append(el(doc, 'span', 'room-name', room.name));
  const meta = el(doc, 'span', 'room-meta');
  room.equipment.forEach((item) => meta.append(el(doc, 'span', 'chip', item)));
  left.append(meta);
  const right = room.blocked ? el(doc, 'span', 'badge-blocked', 'BLOCKED') : el(doc, 'span', 'seats', `${room.capacity} seats`);
  card.append(left, right);
  label.append(input, card);
  return label;
}

/** Re-check when a room and a full time are chosen; otherwise remove the old result. */
function refresh(doc, rooms, now) {
  const room = selectedRoom(doc, rooms);
  renderRoomDetails(doc, room);
  if (room && hasTime(doc)) runCheck(doc, rooms, now); else clearResult(doc);
}

export function runCheck(doc, rooms = ROOMS, now = NOW) {
  const room = selectedRoom(doc, rooms);
  if (!room) return showResult(doc, 'error', messageFor({ reasonCode: 'NO_ROOM' }));
  const date = $('date', doc).value;
  const result = checkAvailability(room, `${date}T${$('start', doc).value}`, `${date}T${$('end', doc).value}`, now);
  showResult(doc, result.available ? 'ok' : 'error', messageFor(result, room));
}

export function renderRooms(doc, rooms = ROOMS, now = NOW) {
  const list = $('rooms', doc);
  const filter = readFilter(doc);
  const filterError = validateFilter(filter);
  const previous = selectedRoom(doc, rooms)?.id;
  const count = $('room-count', doc);
  renderRoomDetails(doc, undefined);

  // No innerHTML anywhere: every text goes in through textContent (AI review 03, finding 4).
  if (filterError) {
    list.replaceChildren(el(doc, 'p', 'empty', messageFor({ reasonCode: filterError })));
    count.textContent = '';
    clearResult(doc);
    return [];
  }
  const matches = filterRooms(rooms, filter);
  // Short announcement for screen readers instead of re-reading the whole list (finding 6).
  count.textContent = `${matches.length} of ${rooms.length} rooms match`;
  if (matches.length === 0) {
    // F4: clear empty state
    list.replaceChildren(el(doc, 'p', 'empty', 'No rooms match your requirements. Try fewer attendees or less equipment.'));
    clearResult(doc);
    return matches;
  }
  list.replaceChildren(...matches.map((room) => roomCard(doc, room, room.id === previous)));
  // If the previously chosen room is filtered out, the old result no longer applies.
  if (!matches.some((r) => r.id === previous)) clearResult(doc);
  renderRoomDetails(doc, selectedRoom(doc, rooms));
  return matches;
}

export function init(doc = document, rooms = ROOMS, now = NOW) {
  // One clock: header text and default date both come from NOW (no hard-coded copies in index.html).
  $('clock', doc).textContent = clockLabel(now);
  if (!$('date', doc).value) $('date', doc).value = isoDate(now);
  const boxes = $('equipment', doc);
  EQUIPMENT.forEach((item) => {
    const label = el(doc, 'label', 'pill');
    const input = el(doc, 'input');
    input.type = 'checkbox';
    input.name = 'equipment';
    input.value = item;
    label.append(input, el(doc, 'span', '', item));
    boxes.appendChild(label);
  });

  $('filters', doc).addEventListener('input', () => renderRooms(doc, rooms, now));
  // F5: changing the selected room refreshes the result.
  $('rooms', doc).addEventListener('change', () => refresh(doc, rooms, now));
  // Editing date/start/end also refreshes, so an old "Available" never stays on screen (finding 1).
  $('form', doc).addEventListener('input', () => refresh(doc, rooms, now));
  $('form', doc).addEventListener('submit', (e) => {
    e.preventDefault();
    runCheck(doc, rooms, now);
  });
  renderRooms(doc, rooms, now);
}

