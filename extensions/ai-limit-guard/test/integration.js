/**
 * Runs the real service worker with an in-memory chrome.* store and a stubbed
 * Gumroad HTTP response, then drives it through its own message router.
 */
import assert from "node:assert/strict";

const store = new Map();
const listeners = { message: null, installed: null, alarm: null };
let badge = { text: "", color: "" };

globalThis.chrome = {
  storage: {
    local: {
      async get(keys) {
        const out = {};
        for (const key of keys) if (store.has(key)) out[key] = store.get(key);
        return out;
      },
      async set(patch) {
        for (const [key, value] of Object.entries(patch)) store.set(key, value);
      },
    },
  },
  action: {
    async setBadgeBackgroundColor({ color }) {
      badge.color = color;
    },
    async setBadgeText({ text }) {
      badge.text = text;
    },
  },
  alarms: {
    create() {},
    onAlarm: { addListener: (fn) => (listeners.alarm = fn) },
  },
  runtime: {
    onInstalled: { addListener: (fn) => (listeners.installed = fn) },
    onMessage: { addListener: (fn) => (listeners.message = fn) },
  },
};

let gumroadReply = { success: true, purchase: { license_key: "K1", email: "a@b.c" } };
globalThis.fetch = async (url, init) => {
  assert.equal(url, "https://api.gumroad.com/v2/licenses/verify");
  assert.equal(init.method, "POST");
  const body = new URLSearchParams(init.body.toString());
  assert.ok(body.get("license_key"));
  assert.ok(body.get("product_id"));
  return { json: async () => gumroadReply };
};

await import("../src/background.js");
assert.ok(listeners.message, "service worker must register a message listener");
await listeners.installed();

function call(message) {
  return new Promise((resolve) => {
    const handled = listeners.message(message, {}, resolve);
    assert.equal(handled, true, `no handler for ${message.type}`);
  });
}

let checks = 0;
async function check(name, fn) {
  await fn();
  checks += 1;
  process.stdout.write(`ok ${name}\n`);
}

await check("usage:add counts a message and paints the badge", async () => {
  const state = await call({ type: "usage:add", site: "chatgpt", text: "hello world, this is a test message" });
  assert.equal(state.perSite.chatgpt.messages, 1);
  assert.equal(state.perSite.chatgpt.limit, 25);
  assert.equal(state.perSite.chatgpt.level, "ok");
  assert.equal(badge.text, "4%");
  assert.equal(badge.color, "#2e7d32");
});

await check("custom limits override the plan preset", async () => {
  await call({ type: "settings:save", settings: { plans: { chatgpt: "plus" }, customLimits: { chatgpt: 4 } } });
  const state = await call({ type: "state:get" });
  assert.equal(state.perSite.chatgpt.limit, 4, "Pro custom limit wins over the Plus preset");
});

await check("badge turns amber at 80 percent and red at the limit", async () => {
  await call({ type: "settings:save", settings: { customLimits: { chatgpt: 5 } } });
  let state = await call({ type: "state:get" });
  assert.equal(state.perSite.chatgpt.messages, 1);
  for (let i = 2; i <= 4; i += 1) {
    state = await call({ type: "usage:add", site: "chatgpt", text: `msg ${i}` });
  }
  assert.equal(state.perSite.chatgpt.messages, 4);
  assert.equal(state.perSite.chatgpt.level, "warn");
  assert.equal(badge.color, "#d68910");
  await call({ type: "settings:save", settings: { customLimits: { chatgpt: 4 } } });
  state = await call({ type: "usage:add", site: "chatgpt", text: "msg 5" });
  assert.equal(state.perSite.chatgpt.messages, 5);
  assert.equal(state.perSite.chatgpt.level, "over");
  assert.equal(badge.color, "#c0392b");
});

await check("state:get reports trial before any licence", async () => {
  const state = await call({ type: "state:get" });
  assert.equal(state.license.status, "trial");
  assert.equal(state.license.entitlement, "pro");
  assert.ok(state.compactPrompt.includes("Compact this conversation"));
});

await check("license:activate verifies with Gumroad and unlocks Pro", async () => {
  const res = await call({ type: "license:activate", key: "K1" });
  assert.equal(res.ok, true);
  assert.equal(res.record.ok, true);
  assert.equal(res.summary.license.entitlement, "pro");
});

await check("a rejected key leaves the recorded licence untouched", async () => {
  gumroadReply = { success: false, message: "That license does not exist for the provided product." };
  const res = await call({ type: "license:activate", key: "BAD" });
  assert.equal(res.ok, false);
  assert.match(res.message, /does not exist/);
  const state = await call({ type: "state:get" });
  assert.equal(state.license.status, "active", "previous good licence still active");
});

await check("history:csv exports rows for Pro", async () => {
  const res = await call({ type: "history:csv" });
  assert.equal(res.ok, true);
  const lines = res.csv.split("\n");
  assert.equal(lines[0], "day,site,messages,tokens");
  assert.ok(lines.length >= 2);
});

await check("unknown message type is ignored", async () => {
  const handled = listeners.message({ type: "nope" }, {}, () => {});
  assert.equal(handled, false);
});

console.log(`\n${checks} integration checks passed`);
