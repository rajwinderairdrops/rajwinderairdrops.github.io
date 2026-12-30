import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  FREE_LEAD_DAYS,
  PRO_LEAD_DAYS,
  RULES,
  dueSoon,
  isDone,
  markDone,
  occurrences,
  pruneDone,
  shiftToWorkingDay,
  toCsv,
  upcoming,
} from "../src/lib/calendar.js";

let checks = 0;
function check(name, fn) {
  fn();
  checks += 1;
  console.log(`ok ${name}`);
}

const now = new Date(2026, 11, 30); // 30 Dec 2026

check("weekend dates move to Monday, weekdays stay put", () => {
  const saturday = new Date(2026, 9, 11); // 11 Oct 2026 is a Sunday
  const shifted = shiftToWorkingDay(saturday);
  assert.equal(shifted.shifted, true);
  assert.equal(shifted.date.getDay(), 1);
  const weekday = shiftToWorkingDay(new Date(2026, 11, 7));
  assert.equal(weekday.shifted, false);
});

check("every rule declares what the engine needs", () => {
  for (const rule of RULES) {
    assert.ok(rule.id && rule.title && rule.note, `${rule.id} is incomplete`);
    assert.ok(["monthly", "fixed"].includes(rule.kind));
    if (rule.kind === "monthly") assert.ok(rule.day >= 1 && rule.day <= 28, `${rule.id} day out of range`);
    else assert.ok(rule.month >= 1 && rule.month <= 12 && rule.day >= 1 && rule.day <= 31);
  }
});

check("monthly rules fire once per month in range", () => {
  const from = new Date(2026, 0, 1);
  const to = new Date(2026, 2, 31);
  const entries = occurrences(from, to, now).filter((e) => e.id === "gstr3b");
  assert.equal(entries.length, 3);
  assert.deepEqual(entries.map((e) => e.due), ["2026-01-20", "2026-02-20", "2026-03-20"]);
});

check("the 20th of September 2026 is a Sunday, so it moves to the 21st", () => {
  const from = new Date(2026, 8, 1);
  const to = new Date(2026, 8, 30);
  const [entry] = occurrences(from, to, now).filter((e) => e.id === "gstr3b");
  assert.equal(entry.due, "2026-09-21");
  assert.equal(entry.shifted, true);
});

check("fixed rules land in the right month", () => {
  const from = new Date(2026, 6, 1);
  const to = new Date(2026, 8, 30);
  const ids = occurrences(from, to, now).map((e) => e.id);
  assert.ok(ids.includes("itr"));
  assert.ok(ids.includes("tax-audit"));
  assert.ok(!ids.includes("gstr9"));
});

check("31 July 2026 is a Friday, so ITR stays on the 31st", () => {
  const [entry] = occurrences(new Date(2026, 6, 1), new Date(2026, 6, 31), now).filter((e) => e.id === "itr");
  assert.equal(entry.due, "2026-07-31");
  assert.equal(entry.shifted, false);
});

check("upcoming is sorted and starts at today", () => {
  const entries = upcoming(now, 60);
  assert.ok(entries.length >= 8);
  const dues = entries.map((e) => e.due);
  assert.deepEqual(dues, [...dues].sort());
  assert.ok(entries.every((e) => e.days >= 0));
  assert.equal(entries[0].days, 1, "7 Jan TDS is the first thing after 30 Dec");
});

check("due soon respects the lead window", () => {
  const free = dueSoon(now, FREE_LEAD_DAYS).map((e) => e.id);
  assert.deepEqual(free, ["gstr9"], "the 31 Dec annual return is the only thing inside a week");
  assert.deepEqual(dueSoon(now, 10).map((e) => e.id), ["gstr9", "tds"]);
  const pro = dueSoon(now, PRO_LEAD_DAYS).map((e) => e.id);
  assert.ok(pro.length > free.length);
  assert.equal(PRO_LEAD_DAYS, 30);
});

check("done marks are per occurrence and prunable", () => {
  const key = "gstr3b:2027-01-20";
  const done = markDone({}, key, now);
  assert.equal(isDone(done, key), true);
  assert.equal(isDone(done, "gstr3b:2027-02-20"), false);
  const old = { "gstr3b:2026-01-20": "2026-01-21", [key]: "2026-12-30" };
  assert.deepEqual(Object.keys(pruneDone(old, now)), [key]);
});

check("csv marks what is done", () => {
  const entries = upcoming(now, 20);
  const csv = toCsv(entries, markDone({}, entries[0].key, now));
  const [header, first] = csv.split("\n");
  assert.equal(header, "due,title,note,done");
  assert.match(first, /"yes"/);
  assert.match(csv, /"no"/);
});

check("manifest asks for alarms and notifications only", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../manifest.json"), "utf8"));
  assert.deepEqual(manifest.permissions.sort(), ["alarms", "notifications", "storage"]);
  assert.equal(manifest.manifest_version, 3);
});

check("no eval or remote code", () => {
  for (const file of ["src/background.js", "src/popup.js", "src/lib/calendar.js"]) {
    const text = fs.readFileSync(path.join(import.meta.dirname, "..", file), "utf8");
    assert.equal(/\beval\s*\(/.test(text), false, `${file} uses eval`);
    assert.equal(/new Function\s*\(/.test(text), false, `${file} builds functions from strings`);
  }
});

console.log(`\n${checks} checks passed`);
