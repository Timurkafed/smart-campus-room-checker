// Small display helpers, shared by app.js and messages.js (one place for time formatting).

const pad = (n) => String(n).padStart(2, '0');

/** "2026-11-02T11:00" -> "11:00" */
export const hhmm = (iso) => iso.slice(11, 16);

/** Date -> "2026-11-02" (local time), for the date input default. */
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Date -> "Mon, 2 Nov 2026 · 10:00" for the header clock. */
export function clockLabel(d) {
  const day = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  return `${day.replace(/^(\w+)/, '$1,').replace(',,', ',')} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
