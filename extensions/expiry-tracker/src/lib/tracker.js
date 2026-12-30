/**
 * Expiry maths for documents, policies and licences.
 * Pure functions: the popup, the alarm handler and the tests all share them.
 */
import { addDays, addMonths, dayKey, daysUntil, parseDay } from "./kit/dates.js";

export const FREE_ITEMS = 10;
export const DEFAULT_LEAD_DAYS = 30;
export const CATEGORIES = ["Insurance", "Licence", "Contract", "Warranty", "Subscription", "Other"];
export const RECURRENCE = ["none", "monthly", "quarterly", "yearly"];

export function normaliseItem(raw = {}) {
  return {
    id: raw.id || `i${Math.random().toString(36).slice(2, 9)}`,
    name: String(raw.name || "").trim(),
    date: String(raw.date || "").slice(0, 10),
    category: CATEGORIES.includes(raw.category) ? raw.category : "Other",
    recurrence: RECURRENCE.includes(raw.recurrence) ? raw.recurrence : "none",
    note: String(raw.note || "").trim(),
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

/** overdue | today | soon | later, with the day count attached. */
export function statusOf(item, now = new Date(), leadDays = DEFAULT_LEAD_DAYS) {
  const days = daysUntil(item.date, now);
  let bucket = "later";
  if (days < 0) bucket = "overdue";
  else if (days === 0) bucket = "today";
  else if (days <= leadDays) bucket = "soon";
  const label =
    days < 0
      ? `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} overdue`
      : days === 0
        ? "today"
        : days === 1
          ? "tomorrow"
          : `in ${days} days`;
  return { days, bucket, label };
}

export function sortItems(items, now = new Date(), leadDays = DEFAULT_LEAD_DAYS) {
  return [...(items || [])]
    .map((item) => ({ item, status: statusOf(item, now, leadDays) }))
    .sort((a, b) => a.status.days - b.status.days || a.item.name.localeCompare(b.item.name));
}

/** Items that deserve a notification today. Overdue items nag for a week, then stop. */
export function dueReminders(items, now = new Date(), leadDays = DEFAULT_LEAD_DAYS) {
  return (items || []).filter((item) => {
    const { days } = statusOf(item, now, leadDays);
    if (days < 0) return days >= -7;
    return days <= leadDays;
  });
}

export function reminderKey(item, now = new Date()) {
  return `${item.id}:${dayKey(now)}`;
}

export function summarise(items, now = new Date(), leadDays = DEFAULT_LEAD_DAYS) {
  const out = { overdue: 0, today: 0, soon: 0, later: 0, total: (items || []).length };
  for (const item of items || []) out[statusOf(item, now, leadDays).bucket] += 1;
  return out;
}

/**
 * Roll a renewed item forward: always one interval past the stored date, and keep
 * stepping while the result is still in the past, so a long-overdue item lands in
 * the future instead of staying overdue.
 */
export function renew(item, from = new Date()) {
  const step = { monthly: 1, quarterly: 3, yearly: 12 }[item.recurrence] || 12;
  // Always add multiples of the interval to the original date, so the day of the
  // month survives a February clamp instead of drifting to the 28th forever.
  const base = parseDay(item.date);
  let periods = 1;
  let next = addMonths(base, step * periods);
  while (next <= from && periods < 400) {
    periods += 1;
    next = addMonths(base, step * periods);
  }
  return { ...item, date: dayKey(next) };
}

export function canAddItem({ items, pro }) {
  return Boolean(pro) || (items || []).length < FREE_ITEMS;
}

export function toCsv(items, now = new Date()) {
  const header = "name,category,date,days_left,bucket,recurrence,note";
  const rows = sortItems(items, now).map(({ item, status }) =>
    [item.name, item.category, item.date, status.days, status.bucket, item.recurrence, item.note]
      .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
      .join(","),
  );
  return [header, ...rows].join("\n");
}
