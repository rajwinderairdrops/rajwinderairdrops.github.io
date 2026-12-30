import { activate, loadState, needsRecheck, verifyKey } from "./lib/kit/license.js";
import { FREE_LEAD_DAYS, PRO_LEAD_DAYS, dueSoon, markDone, pruneDone, upcoming } from "./lib/calendar.js";
import { dayKey } from "./lib/kit/dates.js";

export const FEATURES = {
  free: { leadDays: FREE_LEAD_DAYS, yearView: false, csv: false },
  pro: { leadDays: PRO_LEAD_DAYS, yearView: true, csv: true },
};

export const PRODUCT_ID = "9CwobcXMdblXuphqnht0Lw==";

const STORE = chrome.storage.local;

async function readAll() {
  const stored = await STORE.get(["done", "notified"]);
  return { done: stored.done || {}, notified: stored.notified || {} };
}

async function state() {
  const base = await loadState({ storage: STORE, productId: PRODUCT_ID, features: FEATURES });
  const { done } = await readAll();
  const leadDays = base.licence.features.leadDays;
  const horizon = base.licence.features.yearView ? 365 : 60;
  return { licence: base.licence, leadDays, done, entries: upcoming(new Date(), horizon) };
}

async function notifyDue() {
  const base = await loadState({ storage: STORE, productId: PRODUCT_ID, features: FEATURES });
  const { done, notified } = await readAll();
  const today = new Date();
  const next = { ...notified };
  let sent = 0;
  for (const entry of dueSoon(today, base.licence.features.leadDays)) {
    const key = `${entry.key}:${dayKey(today)}`;
    if (next[key] || done[entry.key]) continue;
    next[key] = true;
    await chrome.notifications.create(key, {
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon-128.png"),
      title: entry.title,
      message: entry.days === 0 ? "Due today" : `Due in ${entry.days} day${entry.days === 1 ? "" : "s"} · ${entry.due}`,
      priority: 1,
    });
    sent += 1;
  }
  await STORE.set({ notified: next, done: pruneDone(done, today) });
  return { sent };
}

async function recheck() {
  const stored = await STORE.get(["license"]);
  if (!stored.license || !needsRecheck(stored.license)) return { skipped: true };
  const res = await verifyKey({ key: stored.license.key, productId: PRODUCT_ID });
  if (res.ok) await STORE.set({ license: res.record });
  return res;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("compliance-reminders", { periodInMinutes: 60 * 6, delayInMinutes: 1 });
  chrome.alarms.create("licence-recheck", { periodInMinutes: 60 * 24 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "compliance-reminders") notifyDue();
  if (alarm.name === "licence-recheck") recheck();
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  const handlers = {
    "state:get": state,
    "reminders:run": notifyDue,
    "entry:toggle": async ({ key }) => {
      const { done } = await readAll();
      const next = done[key] ? { ...done } : markDone(done, key);
      if (done[key]) delete next[key];
      await STORE.set({ done: next });
      return { done: next };
    },
    "license:activate": async ({ key }) =>
      activate({ storage: STORE, key, productId: PRODUCT_ID, features: FEATURES }),
  };
  const handler = handlers[msg && msg.type];
  if (!handler) return false;
  handler(msg)
    .then(reply)
    .catch((err) => reply({ error: String(err) }));
  return true;
});
