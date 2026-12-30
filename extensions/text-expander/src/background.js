import { activate, loadState, needsRecheck, verifyKey } from "./lib/kit/license.js";

export const FEATURES = {
  free: { snippets: 20, importExport: false, folders: false },
  pro: { snippets: Infinity, importExport: true, folders: true },
};

export const PRODUCT_ID = "9CwobcXMdblXuphqnht0Lw==";

const STORE = chrome.storage.local;

async function state() {
  const base = await loadState({ storage: STORE, productId: PRODUCT_ID, features: FEATURES });
  const stored = await STORE.get(["snippets"]);
  return { licence: base.licence, snippetCount: (stored.snippets || []).length };
}

async function recheck() {
  const stored = await STORE.get(["license"]);
  if (!stored.license || !needsRecheck(stored.license)) return { skipped: true };
  const res = await verifyKey({ key: stored.license.key, productId: PRODUCT_ID });
  if (res.ok) await STORE.set({ license: res.record });
  return res;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("licence-recheck", { periodInMinutes: 60 * 24 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "licence-recheck") recheck();
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  const handlers = {
    "state:get": state,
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
