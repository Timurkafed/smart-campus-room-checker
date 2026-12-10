// UI presentation: reads the form, calls the pure rules, renders results.
import { ROOMS, NOW, EQUIPMENT } from '../data/rooms.js';
import { checkAvailability } from '../core/availability.js';
import { filterRooms, validateFilter } from '../core/filters.js';
import { messageFor } from './messages.js';

const $ = (id, doc) => doc.getElementById(id);
const hhmm = (iso) => iso.slice(11, 16);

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
  matches.forEach((room) => {
    const label = doc.createElement('label');
    label.className = 'room';
    const input = doc.createElement('input');
    input.type = 'radio';
    input.name = 'room';
    input.value = room.id;
    if (room.id === previous) input.checked = true;
    const text = doc.createElement('span');
    text.textContent = `${room.name} · ${room.capacity} seats · ${room.equipment.join(', ')}${room.blocked ? ' · BLOCKED' : ''}`;
    label.append(input, text);
    list.appendChild(label);
  });
  // If the previously chosen room is filtered out, the old result no longer applies.
  if (!matches.some((r) => r.id === previous)) clearResult(doc);
  renderRoomDetails(doc, selectedRoom(doc, rooms));
  return matches;
}

export function init(doc = document, rooms = ROOMS, now = NOW) {
  const boxes = $('equipment', doc);
  EQUIPMENT.forEach((item) => {
    const label = doc.createElement('label');
    label.className = 'check';
    label.innerHTML = `<input type="checkbox" name="equipment" value="${item}"> ${item}`;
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
