// UI presentation: reads the form, calls the pure rules, renders results.
import { ROOMS, NOW, EQUIPMENT } from '../data/rooms.js';
import { checkAvailability } from '../core/availability.js';
import { filterRooms, validateFilter } from '../core/filters.js';
import { messageFor } from './messages.js';
import { hhmm, isoDate, clockLabel } from './format.js';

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

function renderRoomDetails(doc, room) {
  const box = $('room-details', doc);
  if (!room) { box.innerHTML = ''; return; }
  box.innerHTML = '';
  const h = doc.createElement('h3');
  h.textContent = `${room.name} — existing bookings`;
  const ul = doc.createElement('ul');
  room.bookings.forEach((b) => {
    const li = doc.createElement('li');
    li.textContent = `${hhmm(b.start)} – ${hhmm(b.end)}`;
    ul.appendChild(li);
  });
  if (room.bookings.length === 0) {
    const li = doc.createElement('li');
    li.textContent = 'No bookings today';
    ul.appendChild(li);
  }
  box.append(h, ul);
}

const el = (doc, tag, className, text) => {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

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
  list.innerHTML = '';
  renderRoomDetails(doc, undefined);

  if (filterError) {
    list.innerHTML = `<p class="empty">${messageFor({ reasonCode: filterError })}</p>`;
    clearResult(doc);
    return [];
  }
  const matches = filterRooms(rooms, filter);
  if (matches.length === 0) {
    // F4: clear empty state
    list.innerHTML = '<p class="empty">No rooms match your requirements. Try fewer attendees or less equipment.</p>';
    clearResult(doc);
    return matches;
  }
  matches.forEach((room) => list.appendChild(roomCard(doc, room, room.id === previous)));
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
  $('rooms', doc).addEventListener('change', () => {
    renderRoomDetails(doc, selectedRoom(doc, rooms));
    if (hasTime(doc)) runCheck(doc, rooms, now); else clearResult(doc);
  });
  $('form', doc).addEventListener('submit', (e) => {
    e.preventDefault();
    runCheck(doc, rooms, now);
  });
  renderRooms(doc, rooms, now);
}

if (typeof document !== 'undefined' && document.getElementById('form') && !globalThis.__TEST__) init();
