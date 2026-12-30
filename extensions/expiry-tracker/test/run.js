import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  canAddItem,
  dueReminders,
  normaliseItem,
  reminderKey,
  renew,
  sortItems,
  statusOf,
  summarise,
  toCsv,
} from "../src/lib/tracker.js";
import { dayKey } from "../src/lib/kit/dates.js";

let checks = 0;
function check(name, fn) {
  fn();
  checks += 1;
  console.log(`ok ${name}`);
}

const now = new Date(2026, 11, 30); // 30 Dec 2026, local

check("status buckets by day count", () => {
  assert.equal(statusOf({ date: "2026-12-30" }, now).bucket, "today");
  assert.equal(statusOf({ date: "2026-12-31" }, now).bucket, "soon");
  assert.equal(statusOf({ date: "2027-01-29" }, now).bucket, "soon");
  assert.equal(statusOf({ date: "2027-03-01" }, now).bucket, "later");
  assert.equal(statusOf({ date: "2026-12-20" }, now).bucket, "overdue");
});

check("labels read like a person wrote them", () => {
  assert.equal(statusOf({ date: "2026-12-30" }, now).label, "today");
  assert.equal(statusOf({ date: "2026-12-31" }, now).label, "tomorrow");
  assert.equal(statusOf({ date: "2027-01-02" }, now).label, "in 3 days");
  assert.equal(statusOf({ date: "2026-12-28" }, now).label, "2 days overdue");
  assert.equal(statusOf({ date: "2026-12-29" }, now).label, "1 day overdue");
});

check("pro lead time widens the soon bucket", () => {
  assert.equal(statusOf({ date: "2027-02-20" }, now, 30).bucket, "later");
  assert.equal(statusOf({ date: "2027-02-20" }, now, 90).bucket, "soon");
});

check("sorting puts the most urgent first", () => {
  const items = [
    { id: "a", name: "Later", date: "2027-06-01" },
    { id: "b", name: "Overdue", date: "2026-12-01" },
    { id: "c", name: "Soon", date: "2027-01-05" },
  ];
  assert.deepEqual(sortItems(items, now).map((row) => row.item.id), ["b", "c", "a"]);
});

check("reminders fire inside the lead window and stop nagging after a week", () => {
  const items = [
    { id: "a", name: "In window", date: "2027-01-10" },
    { id: "b", name: "Far", date: "2027-06-01" },
    { id: "c", name: "Overdue 3 days", date: "2026-12-27" },
    { id: "d", name: "Overdue 30 days", date: "2026-11-30" },
  ];
  const due = dueReminders(items, now, 30).map((i) => i.id);
  assert.deepEqual(due, ["a", "c"]);
});

check("one notification per item per day", () => {
  const item = { id: "a", name: "Policy", date: "2027-01-10" };
  assert.equal(reminderKey(item, now), "a:2026-12-30");
  assert.equal(reminderKey(item, new Date(2026, 11, 31)), "a:2026-12-31");
});

check("summary counts every bucket", () => {
  const items = [
    { id: "a", date: "2026-12-01" },
    { id: "b", date: "2026-12-30" },
    { id: "c", date: "2027-01-10" },
    { id: "d", date: "2027-08-01" },
  ];
  const counts = summarise(items, now, 30);
  assert.deepEqual(counts, { overdue: 1, today: 1, soon: 1, later: 1, total: 4 });
});

check("renew rolls monthly, quarterly and yearly dates forward", () => {
  assert.equal(renew({ date: "2026-01-31", recurrence: "monthly" }, new Date(2026, 0, 5)).date, "2026-02-28");
  assert.equal(renew({ date: "2026-01-31", recurrence: "quarterly" }, new Date(2026, 0, 5)).date, "2026-04-30");
  assert.equal(renew({ date: "2025-03-15", recurrence: "yearly" }, new Date(2026, 0, 5)).date, "2026-03-15");
  assert.equal(renew({ date: "2026-05-01", recurrence: "yearly" }, new Date(2026, 0, 5)).date, "2027-05-01");
});

check("one-off renewals step yearly until they land in the future", () => {
  assert.equal(renew({ date: "2025-01-01", recurrence: "none" }, now).date, "2027-01-01");
  assert.equal(renew({ date: "2026-11-01", recurrence: "none" }, now).date, "2027-11-01");
});

check("a badly overdue monthly item catches up to the next real date", () => {
  assert.equal(renew({ date: "2025-01-31", recurrence: "monthly" }, now).date, "2026-12-31");
  assert.equal(renew({ date: "2025-01-31", recurrence: "monthly" }, new Date(2026, 0, 15)).date, "2026-01-31");
  assert.equal(renew({ date: "2025-01-31", recurrence: "monthly" }, new Date(2026, 1, 15)).date, "2026-02-28");
});

check("free plan stops at ten items", () => {
  const many = Array.from({ length: 10 }, (_, i) => ({ id: `i${i}`, name: `x${i}`, date: "2027-01-01" }));
  assert.equal(canAddItem({ items: many, pro: false }), false);
  assert.equal(canAddItem({ items: many, pro: true }), true);
});

check("normalise keeps known categories and drops junk recurrence", () => {
  const item = normaliseItem({ name: "  Policy ", date: "2027-01-01T10:00:00Z", category: "Nonsense", recurrence: "weekly" });
  assert.equal(item.name, "Policy");
  assert.equal(item.date, "2027-01-01");
  assert.equal(item.category, "Other");
  assert.equal(item.recurrence, "none");
  assert.ok(item.id.startsWith("i"));
});

check("csv has a header and quotes commas", () => {
  const csv = toCsv([{ id: "a", name: 'Policy, shop', category: "Insurance", date: "2027-01-10", recurrence: "yearly", note: 'say "hi"' }], now);
  const [header, row] = csv.split("\n");
  assert.equal(header, "name,category,date,days_left,bucket,recurrence,note");
  assert.match(row, /"Policy, shop"/);
  assert.match(row, /"say ""hi"""/);
  assert.match(row, /"11"/);
});

check("manifest asks only for what it uses", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../manifest.json"), "utf8"));
  assert.deepEqual(manifest.permissions.sort(), ["alarms", "notifications", "storage"]);
  assert.deepEqual(manifest.host_permissions, ["https://api.gumroad.com/*"]);
  assert.equal(manifest.manifest_version, 3);
});

console.log(`\n${checks} checks passed`);
