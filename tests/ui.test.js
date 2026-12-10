// @vitest-environment jsdom
// UI / integration checks: real index.html + real modules in a simulated browser (jsdom).
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { init } from '../src/ui/app.js'; // app.js has no side effects; main.js starts it in the browser

const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>'));
const $ = (sel) => document.querySelector(sel);

function setValue(sel, value, event = 'input') {
  const el = $(sel);
  el.value = value;
  el.dispatchEvent(new Event(event, { bubbles: true }));
}
function tick(sel) {
  const el = $(sel);
  el.checked = true;
  el.dispatchEvent(new Event(sel.includes('room') ? 'change' : 'input', { bubbles: true }));
}
const submit = () => $('#form').dispatchEvent(new Event('submit', { cancelable: true }));
const roomIds = () => [...document.querySelectorAll('input[name="room"]')].map((el) => el.value);

beforeEach(() => {
  document.body.innerHTML = body;
  init(document);
});

describe('UI behaviour', () => {
  it('T18 filtering shows only matching rooms, and an empty state when nothing matches (F1, F2, F4)', () => {
    expect(roomIds()).toHaveLength(5);
    setValue('#attendees', '10');
    tick('input[name="equipment"][value="video-conference"]');
    expect(roomIds()).toEqual(['MR1', 'AUD']);
    setValue('#attendees', '200');
    expect(roomIds()).toEqual([]);
    expect($('#rooms').textContent).toContain('No rooms match');
  });

  it('T19 end-to-end check, then switching room refreshes the result (F5)', () => {
    setValue('#start', '11:00');
    setValue('#end', '12:00');
    tick('input[name="room"][value="R301"]');
    expect($('#result').className).toBe('result error');
    expect($('#result').textContent).toContain('overlaps an existing booking 11:00–12:00');

    tick('input[name="room"][value="MR1"]'); // no button press needed
    expect($('#result').className).toBe('result ok');
    expect($('#result').textContent).toContain('Meeting Room 1 is free');
  });

  it('T20 blocked room shows Unavailable; 121 minutes shows the length message (AC2, AC3, AC6)', () => {
    tick('input[name="room"][value="AUD"]');
    setValue('#start', '16:00');
    setValue('#end', '17:00');
    submit();
    expect($('#result').textContent).toContain('is blocked');

    tick('input[name="room"][value="MR1"]');
    setValue('#end', '18:01');
    submit();
    expect($('#result').textContent).toBe('Maximum booking length is 120 minutes.');
  });

  it('T21 invalid attendees show feedback; no room chosen shows feedback', () => {
    setValue('#attendees', '0');
    expect($('#rooms').textContent).toContain('at least 1');
    setValue('#attendees', '2');
    setValue('#start', '16:00');
    setValue('#end', '17:00');
    submit();
    expect($('#result').textContent).toBe('Please choose a room first.');
  });
});

describe('One clock (AI suggestion accepted)', () => {
  it('T25 header clock and default date are built from the injected "now", not hard-coded', async () => {
    const { ROOMS } = await import('../src/data/rooms.js');
    document.body.innerHTML = body;
    init(document, ROOMS, new Date('2026-12-01T09:30:00'));
    expect($('#clock').textContent).toBe('Tue, 1 Dec 2026 · 09:30');
    expect($('#date').value).toBe('2026-12-01');
  });
});

describe('UI checks added after AI review (docs/ai/03, docs/ai/04)', () => {
  const pick = (id) => tick(`input[name="room"][value="${id}"]`);
  it('T31 each validation message reaches the page', () => {
    pick('MR1');
    setValue('#start', '13:00'); setValue('#end', '12:00'); submit();
    expect($('#result').textContent).toBe('End time must be after start time.');
    setValue('#start', '09:00'); setValue('#end', '09:30'); submit();
    expect($('#result').textContent).toBe('Start time must be later than the current time.');
    setValue('#start', '16:00'); setValue('#end', ''); submit();
    expect($('#result').textContent).toBe('Please fill in a valid date, start and end time.');
    expect($('#result').className).toBe('result error');
  });
  it('T32 switching from an available room to a blocked room turns the result red', () => {
    setValue('#start', '16:00'); setValue('#end', '17:00');
    pick('MR1');
    expect($('#result').className).toBe('result ok');
    pick('AUD');
    expect($('#result').className).toBe('result error');
    expect($('#result').textContent).toContain('Main Auditorium is blocked');
  });
  it('T33 when the filter hides the selected room, the old result is cleared', () => {
    setValue('#start', '16:00'); setValue('#end', '17:00');
    pick('MR1');
    setValue('#attendees', '11');
    expect(roomIds()).toEqual(['R301', 'LAB2', 'AUD']);
    expect(document.querySelector('input[name="room"]:checked')).toBeNull();
    expect($('#result').textContent).toBe('');
    setValue('#attendees', '200');
    expect($('#rooms').textContent).toContain('No rooms match');
    expect($('#result').textContent).toBe('');
  });
  it('T34 editing the time after a check updates the result (no stale "Available")', () => {
    pick('R301');
    setValue('#start', '12:00'); setValue('#end', '13:00'); submit();
    expect($('#result').className).toBe('result ok');
    setValue('#start', '11:00'); setValue('#end', '12:00');
    expect($('#result').className).toBe('result error');
    expect($('#result').textContent).toContain('overlaps an existing booking 11:00–12:00');
  });
  it('T35 room details list only the bookings on the selected date', () => {
    pick('R301');
    expect($('#room-details').textContent).toContain('11:00 – 12:00');
    setValue('#date', '2026-11-03');
    expect($('#room-details').textContent).not.toContain('11:00 – 12:00');
    expect($('#room-details').textContent).toContain('No bookings on this day');
  });
});
