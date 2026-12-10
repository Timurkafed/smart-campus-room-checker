// @vitest-environment jsdom
// UI / integration checks: real index.html + real modules in a simulated browser (jsdom).
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

globalThis.__TEST__ = true; // stop app.js from auto-starting; the test calls init() itself
const { init } = await import('../src/ui/app.js');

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
