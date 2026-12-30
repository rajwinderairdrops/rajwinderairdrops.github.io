import { activate, loadState, needsRecheck, verifyKey } from "./lib/kit/license.js";
import { DEFAULT_LEAD_DAYS, dueReminders, reminderKey, summarise } from "./lib/tracker.js";

export const FEATURES = {
  free: { items: 10, leadDays: 30, csv: false, recurrence: false },
  pro: { items: Infinity, leadDays: 90, csv: true, recurrence: true },
};

export const PRODUCT_ID = "9CwobcXMdblXuphqnht0Lw==";

const STORE = chrome.storage.local;

async function readAll() {
  const stored = await STORE.get(["items", "notified", "license", "installAt"]);
  return {
    items: stored.items || [],
    notified: stored.notified || {},
    license: stored.license || null,
  };
}

async function state() {
  const base = await loadState({ storage: STORE, productId: PRODUCT_ID, features: FEATURES });
  const { items } = await readAll();
  const leadDays = base.licence.entitlement === "pro" ? FEATURES.pro.leadDays : DEFAULT_LEAD_DAYS;
  return {
    licence: base.licence,
    items,
    leadDays,
    summary: summarise(items, new Date(), leadDays),
  };
}

async function notifyDue() {
  const { items, notified } = await readAll();
  const stored = await STORE.get(["license"]);
  const base = await loadState({ storage: STORE, productId: PRODUCT_ID, features: FEATURES });
  const leadDays = base.licence.entitlement === "pro" ? FEATURES.pro.leadDays : DEFAULT_LEAD_DAYS;
  const today = new Date();
  const next = { ...notified };
  let sent = 0;
  for (const item of dueReminders(items, today, leadDays)) {
    const key = reminderKey(item, today);
    if (next[key]) continue;
    next[key] = true;
    await chrome.notifications.create(key, {
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon-128.png"),
      title: item.name || "Renewal due",
      message: `${item.category} · ${item.date}`,
      priority: 1,
    });
    sent += 1;
  }
  await STORE.set({ notified: next });
  return { sent, licence: stored.license ? "checked" : "none" };
}

async function recheck() {
  const stored = await STORE.get(["license"]);
  if (!stored.license || !needsRecheck(stored.license)) return { skipped: true };
  const res = await verifyKey({ key: stored.license.key, productId: PRODUCT_ID });
  if (res.ok) await STORE.set({ license: res.record });
  return res;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("daily-reminders", { periodInMinutes: 60 * 6, delayInMinutes: 1 });
  chrome.alarms.create("licence-recheck", { periodInMinutes: 60 * 24 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "daily-reminders") notifyDue();
  if (alarm.name === "licence-recheck") recheck();
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  const handlers = {
    "state:get": state,
    "reminders:run": notifyDue,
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
