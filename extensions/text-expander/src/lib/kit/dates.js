/**
 * Local-date helpers. Every extension here counts in the user's own calendar,
 * never UTC, so a reminder set for "tomorrow" cannot fire a day early.
 */

export function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parse "YYYY-MM-DD" as local midnight, not UTC midnight. */
export function parseDay(key) {
  const [y, m, d] = String(key).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** Month arithmetic that clamps 31 Jan + 1 month to 28/29 Feb instead of overflowing. */
export function addMonths(date, months) {
  const day = date.getDate();
  const first = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return new Date(first.getFullYear(), first.getMonth(), Math.min(day, lastDay));
}

export function addDays(date, days) {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

/** Whole days from `now` to `key`, both taken as local midnights. */
export function daysUntil(key, now = new Date()) {
  const target = parseDay(key);
  const today = parseDay(dayKey(now));
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function formatDay(key) {
  const d = parseDay(key);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
