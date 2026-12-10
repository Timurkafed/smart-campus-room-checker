// Small display helpers, shared by app.js and messages.js (one place for time formatting).

const pad = (n) => String(n).padStart(2, '0');

/** "2026-11-02T11:00" -> "11:00" */
export const hhmm = (iso) => iso.slice(11, 16);

/** Date -> "2026-11-02" (local time), for the date input default. */
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Date -> "Mon, 2 Nov 2026 · 10:00" for the header clock (fixed names, no browser locale tricks). */
export const clockLabel = (d) =>
  `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** "2026-11-03" -> "3 Nov" */
export const dayLabel = (iso) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
