import {
  COMPACT_PROMPT,
  dayKey,
  emptyDay,
  estimateTokens,
  historyToCsv,
  level,
  limitFor,
  recordMessage,
  usedFraction,
} from "./lib/usage.js";
import {
  evaluate,
  needsRecheck,
  recordFromGumroad,
  RECHECK_DAYS,
} from "./lib/license-core.js";

const DEFAULT_PRODUCT_ID = "9CwobcXMdblXuphqnht0Lw==";
const STORE = chrome.storage.local;

const defaults = {
  installAt: null,
  settings: {
    plans: { chatgpt: "free", claude: "free", gemini: "free" },
    customLimits: {},
    productId: DEFAULT_PRODUCT_ID,
  },
  license: null,
  history: {},
};

async function readState() {
  const stored = await STORE.get(["installAt", "settings", "license", "history"]);
  const state = {
    installAt: stored.installAt ? new Date(stored.installAt) : null,
    settings: { ...defaults.settings, ...(stored.settings || {}) },
    license: stored.license || null,
    history: stored.history || {},
  };
  if (!state.installAt) {
    state.installAt = new Date();
    await STORE.set({ installAt: state.installAt.toISOString() });
  }
  return state;
}

function todayOf(state, now = new Date()) {
  return state.history[dayKey(now)] || emptyDay(dayKey(now));
}

async function paintBadge(used, limit) {
  const fraction = limit > 0 ? used / limit : 0;
  const lvl = level(fraction);
  const color = lvl === "over" ? "#c0392b" : lvl === "warn" ? "#d68910" : "#2e7d32";
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text: used ? `${Math.round(fraction * 100)}%` : "" });
}

async function summary() {
  const state = await readState();
  const today = todayOf(state);
  const lic = evaluate({ installAt: state.installAt, record: state.license, now: new Date() });
  const perSite = {};
  for (const site of ["chatgpt", "claude", "gemini"]) {
    const bucket = today.sites[site] || { messages: 0, tokens: 0 };
    perSite[site] = {
      ...bucket,
      limit: limitFor(state.settings, site),
      fraction: usedFraction(today, state.settings, site),
      level: level(usedFraction(today, state.settings, site)),
    };
  }
  return { day: today.day, total: { messages: today.messages, tokens: today.tokens }, perSite, license: lic, settings: state.settings, compactPrompt: COMPACT_PROMPT };
}

async function addUsage({ site, text }) {
  const state = await readState();
  const key = dayKey();
  const updated = recordMessage(state.history[key], { site, tokens: estimateTokens(text) });
  state.history = { ...state.history, [key]: updated };
  await STORE.set({ history: state.history });
  const bucket = updated.sites[site];
  await paintBadge(bucket.messages, limitFor(state.settings, site));
  return summary();
}

async function verifyWithGumroad({ key }) {
  const state = await readState();
  const productId = state.settings.productId || DEFAULT_PRODUCT_ID;
  const body = new URLSearchParams({
    product_id: productId,
    license_key: key,
    increment_uses_count: "false",
  });
  let payload;
  try {
    const res = await fetch("https://api.gumroad.com/v2/licenses/verify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    payload = await res.json();
  } catch (err) {
    return { ok: false, message: "network_error", detail: String(err) };
  }
  if (!payload || !payload.success) {
    return { ok: false, message: (payload && payload.message) || "invalid_key" };
  }
  const record = recordFromGumroad(payload, productId);
  record.key = key;
  await STORE.set({ license: record });
  return { ok: true, record, summary: await summary() };
}

async function recheckIfDue() {
  const state = await readState();
  if (!state.license || !state.license.key) return { skipped: true };
  if (!needsRecheck(state.license)) return { skipped: true };
  return verifyWithGumroad({ key: state.license.key });
}

async function rollover() {
  const state = await readState();
  const lic = evaluate({ installAt: state.installAt, record: state.license, now: new Date() });
  const keep = lic.features.historyDays;
  const cutoff = Date.now() - keep * 86400000;
  const trimmed = {};
  for (const [key, value] of Object.entries(state.history)) {
    if (new Date(`${key}T00:00:00`).getTime() >= cutoff) trimmed[key] = value;
  }
  await STORE.set({ history: trimmed });
  const today = trimmed[dayKey()];
  const msgs = today ? today.messages : 0;
  await paintBadge(msgs, limitFor(state.settings, "chatgpt"));
}

async function csvForUser() {
  const state = await readState();
  const lic = evaluate({ installAt: state.installAt, record: state.license, now: new Date() });
  if (!lic.features.csvExport) {
    return { ok: false, message: "pro_required" };
  }
  return { ok: true, csv: historyToCsv(state.history) };
}

chrome.runtime.onInstalled.addListener(async () => {
  await readState();
  chrome.alarms.create("rollover", { periodInMinutes: 60 });
  chrome.alarms.create("license-recheck", { periodInMinutes: 60 * 24 });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "rollover") await rollover();
  if (alarm.name === "license-recheck") await recheckIfDue();
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  const handlers = {
    "state:get": summary,
    "usage:add": addUsage,
    "license:activate": verifyWithGumroad,
    "license:recheck": recheckIfDue,
    "history:csv": csvForUser,
    "settings:save": async ({ settings }) => {
      const state = await readState();
      state.settings = { ...state.settings, ...settings };
      await STORE.set({ settings: state.settings });
      return summary();
    },
  };
  const handler = handlers[msg && msg.type];
  if (!handler) return false;
  handler(msg)
    .then(reply)
    .catch((err) => reply({ error: String(err) }));
  return true;
});

export { RECHECK_DAYS };
