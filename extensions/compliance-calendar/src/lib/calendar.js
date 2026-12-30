/**
 * Indian statutory due dates as a small rule engine.
 *
 * Monthly rules repeat on a day of the month, fixed rules happen once a year.
 * When a date lands on a weekend it moves to Monday, which is the pattern the
 * portals follow in practice; the popup labels those rows as adjusted.
 */
import { addDays, dayKey, daysUntil, parseDay } from "./kit/dates.js";

export const FREE_LEAD_DAYS = 7;
export const PRO_LEAD_DAYS = 30;

export const RULES = [
  { id: "tds", title: "TDS / TCS deposit", kind: "monthly", day: 7, note: "Challan ITNS-281" },
  { id: "gstr1", title: "GSTR-1 (outward supplies)", kind: "monthly", day: 11, note: "Monthly filers" },
  { id: "pfesi", title: "PF and ESI payment", kind: "monthly", day: 15, note: "EPFO and ESIC portals" },
  { id: "gstr3b", title: "GSTR-3B (summary + tax)", kind: "monthly", day: 20, note: "Monthly filers" },
  { id: "advance-tax-q1", title: "Advance tax — 15%", kind: "fixed", month: 6, day: 15, note: "FY instalment 1" },
  { id: "advance-tax-q2", title: "Advance tax — 45%", kind: "fixed", month: 9, day: 15, note: "FY instalment 2" },
  { id: "advance-tax-q3", title: "Advance tax — 75%", kind: "fixed", month: 12, day: 15, note: "FY instalment 3" },
  { id: "advance-tax-q4", title: "Advance tax — 100%", kind: "fixed", month: 3, day: 15, note: "FY instalment 4" },
  { id: "tds-return-q1", title: "TDS return Q1", kind: "fixed", month: 7, day: 31, note: "Apr-Jun quarter" },
  { id: "tds-return-q2", title: "TDS return Q2", kind: "fixed", month: 10, day: 31, note: "Jul-Sep quarter" },
  { id: "tds-return-q3", title: "TDS return Q3", kind: "fixed", month: 1, day: 31, note: "Oct-Dec quarter" },
  { id: "tds-return-q4", title: "TDS return Q4", kind: "fixed", month: 5, day: 31, note: "Jan-Mar quarter" },
  { id: "itr", title: "ITR — non-audit cases", kind: "fixed", month: 7, day: 31, note: "Individuals, small business" },
  { id: "tax-audit", title: "Tax audit report", kind: "fixed", month: 9, day: 30, note: "Form 3CA/3CB-3CD" },
  { id: "itr-audit", title: "ITR — audited cases", kind: "fixed", month: 10, day: 31, note: "With audit report" },
  { id: "gstr9", title: "GSTR-9 / 9C annual return", kind: "fixed", month: 12, day: 31, note: "Previous financial year" },
];

/** Saturday or Sunday moves to the following Monday. */
export function shiftToWorkingDay(date) {
  const day = date.getDay();
  if (day === 6) return { date: addDays(date, 2), shifted: true };
  if (day === 0) return { date: addDays(date, 1), shifted: true };
  return { date, shifted: false };
}

function monthlyDates(rule, from, to) {
  const out = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  while (cursor <= to) {
    const raw = new Date(cursor.getFullYear(), cursor.getMonth(), rule.day);
    if (raw >= from && raw <= to) out.push(raw);
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return out;
}

function fixedDates(rule, from, to) {
  const out = [];
  for (let year = from.getFullYear() - 1; year <= to.getFullYear(); year += 1) {
    const raw = new Date(year, rule.month - 1, rule.day);
    if (raw >= from && raw <= to) out.push(raw);
  }
  return out;
}

/**
 * @returns {Array<{id:string,key:string,title:string,note:string,due:string,shifted:boolean,days:number}>}
 */
export function occurrences(from, to, now = new Date()) {
  const out = [];
  for (const rule of RULES) {
    const dates = rule.kind === "monthly" ? monthlyDates(rule, from, to) : fixedDates(rule, from, to);
    for (const raw of dates) {
      const { date, shifted } = shiftToWorkingDay(raw);
      if (date < from || date > to) continue;
      const due = dayKey(date);
      out.push({
        id: rule.id,
        key: `${rule.id}:${due}`,
        title: rule.title,
        note: rule.note,
        due,
        shifted,
        days: daysUntil(due, now),
      });
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title));
}

export function upcoming(now = new Date(), days = 60) {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return occurrences(from, addDays(from, days), now);
}

export function dueSoon(now = new Date(), leadDays = FREE_LEAD_DAYS) {
  return upcoming(now, leadDays + 1).filter((entry) => entry.days >= 0 && entry.days <= leadDays);
}

export function markDone(done, key, now = new Date()) {
  return { ...(done || {}), [key]: dayKey(now) };
}

export function isDone(done, key) {
  return Boolean(done && done[key]);
}

/** Drop done marks older than the entry they belong to, so storage stays small. */
export function pruneDone(done, now = new Date()) {
  const cutoff = addDays(now, -120);
  const out = {};
  for (const [key, stamped] of Object.entries(done || {})) {
    if (parseDay(String(stamped).slice(0, 10)) >= cutoff) out[key] = stamped;
  }
  return out;
}

export function toCsv(entries, done) {
  const header = "due,title,note,done";
  const rows = entries.map((entry) =>
    [entry.due, entry.title, entry.note, isDone(done, entry.key) ? "yes" : "no"]
      .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
      .join(","),
  );
  return [header, ...rows].join("\n");
}
