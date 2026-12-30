import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

import {
  FREE_BUILD,
  OFFLINE_GRACE_DAYS,
  RECHECK_DAYS,
  TRIAL_DAYS,
  activate,
  evaluate,
  loadState,
  looksLikeKey,
  needsRecheck,
  recordFromGumroad,
  verifyKey,
} from "../license.js";
import { addDays, addMonths, dayKey, daysUntil, formatDay, parseDay } from "../dates.js";

let checks = 0;
async function check(name, fn) {
  await fn();
  checks += 1;
  console.log(`ok ${name}`);
}

const features = {
  free: { documentsPerMonth: 5 },
  pro: { documentsPerMonth: Infinity },
};
const day = (y, m, d) => new Date(y, m - 1, d, 12, 0, 0);

function memoryStore(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    async get(keys) {
      const out = {};
      for (const key of keys) if (map.has(key)) out[key] = map.get(key);
      return out;
    },
    async set(patch) {
      for (const [key, value] of Object.entries(patch)) map.set(key, value);
    },
    dump: () => Object.fromEntries(map),
  };
}

await check("a fresh install is on trial with full features", () => {
  const state = evaluate({ installAt: day(2026, 12, 1), record: null, now: day(2026, 12, 3), features });
  assert.equal(state.status, "trial");
  assert.equal(state.entitlement, "pro");
  assert.equal(state.daysLeft, TRIAL_DAYS - 2);
});

await check("trial runs out after seven days", () => {
  const state = evaluate({ installAt: day(2026, 12, 1), record: null, now: day(2026, 12, 9), features });
  assert.equal(state.status, "expired");
  assert.equal(state.entitlement, "free");
  assert.equal(state.reason, "trial_over");
});

await check("a verified key keeps Pro for a week, then grace, then free", () => {
  const record = { ok: true, checkedAt: day(2026, 12, 1).toISOString(), key: "K", cancelled: false };
  const fresh = evaluate({ installAt: day(2026, 1, 1), record, now: day(2026, 12, 3), features });
  assert.equal(fresh.status, "active");
  const stale = evaluate({ installAt: day(2026, 1, 1), record, now: day(2026, 12, 10), features });
  assert.equal(stale.status, "grace");
  assert.equal(stale.entitlement, "pro");
  const dead = evaluate({
    installAt: day(2026, 1, 1),
    record,
    now: day(2026, 12, 1 + RECHECK_DAYS + OFFLINE_GRACE_DAYS + 1),
    features,
  });
  assert.equal(dead.status, "expired");
  assert.equal(dead.entitlement, "free");
});

await check("a cancelled subscription drops to free at once", () => {
  const record = { ok: true, checkedAt: day(2026, 12, 1).toISOString(), cancelled: true };
  const state = evaluate({ installAt: day(2026, 1, 1), record, now: day(2026, 12, 2), features });
  assert.equal(state.status, "expired");
  assert.equal(state.entitlement, "free");
});

await check("recheck is due weekly, not on every open", () => {
  const record = { ok: true, checkedAt: day(2026, 12, 1).toISOString() };
  assert.equal(needsRecheck(record, day(2026, 12, 3)), false);
  assert.equal(needsRecheck(record, day(2026, 12, 9)), true);
  assert.equal(needsRecheck(null, day(2026, 12, 3)), true);
});

await check("keys are checked for shape before any network call", () => {
  assert.equal(looksLikeKey("6F0E4C97-B72A4E69-A11BF6C4-AF6517E7"), true);
  assert.equal(looksLikeKey("nope"), false);
  assert.equal(looksLikeKey(""), false);
});

await check("a well formed key never reaches the network when malformed", async () => {
  let called = false;
  const res = await verifyKey({
    key: "abc",
    productId: "P",
    fetchImpl: async () => {
      called = true;
      return { json: async () => ({ success: true }) };
    },
  });
  assert.equal(res.ok, false);
  assert.equal(res.message, "key_format");
  assert.equal(called, false);
});

await check("a successful verify records the subscription state", async () => {
  const res = await verifyKey({
    key: "AAAA1111-BBBB2222-CCCC3333-DDDD4444",
    productId: "PROD",
    fetchImpl: async (url, init) => {
      assert.equal(url, "https://api.gumroad.com/v2/licenses/verify");
      assert.equal(init.method, "POST");
      assert.match(init.body.toString(), /product_id=PROD/);
      assert.match(init.body.toString(), /increment_uses_count=false/);
      return {
        json: async () => ({
          success: true,
          purchase: { license_key: "AAAA1111-BBBB2222-CCCC3333-DDDD4444", price: 499, subscription_cancelled_at: null },
        }),
      };
    },
  });
  assert.equal(res.ok, true);
  assert.equal(res.record.ok, true);
  assert.equal(res.record.productId, "PROD");
  assert.equal(res.record.cancelled, false);
});

await check("a rejected key surfaces the Gumroad message", async () => {
  const res = await verifyKey({
    key: "AAAA1111-BBBB2222-CCCC3333-DDDD4444",
    productId: "PROD",
    fetchImpl: async () => ({ json: async () => ({ success: false, message: "That license does not exist" }) }),
  });
  assert.equal(res.ok, false);
  assert.match(res.message, /does not exist/);
});

await check("a network failure does not throw into the caller", async () => {
  const res = await verifyKey({
    key: "AAAA1111-BBBB2222-CCCC3333-DDDD4444",
    productId: "PROD",
    fetchImpl: async () => {
      throw new Error("offline");
    },
  });
  assert.equal(res.ok, false);
  assert.equal(res.message, "network_error");
});

await check("loadState stamps the install date once", async () => {
  const store = memoryStore();
  const first = await loadState({ storage: store, productId: "P", features, now: day(2026, 12, 1), freeBuild: false });
  assert.equal(dayKey(first.installAt), "2026-12-01");
  const second = await loadState({ storage: store, productId: "P", features, now: day(2026, 12, 5), freeBuild: false });
  assert.equal(dayKey(second.installAt), "2026-12-01");
  assert.equal(second.licence.status, "trial");
});

await check("activate stores the record and returns Pro", async () => {
  const store = memoryStore();
  const res = await activate({
    storage: store,
    key: "AAAA1111-BBBB2222-CCCC3333-DDDD4444",
    productId: "P",
    features,
    now: day(2026, 12, 2),
    fetchImpl: async () => ({ json: async () => ({ success: true, purchase: { license_key: "AAAA1111-BBBB2222-CCCC3333-DDDD4444" } }) }),
  });
  assert.equal(res.ok, true);
  assert.equal(res.licence.entitlement, "pro");
  assert.equal(store.dump().license.ok, true);
});

await check("recordFromGumroad treats an ended subscription as ended", () => {
  const record = recordFromGumroad({ success: true, purchase: { subscription_ended_at: "2026-12-01" } }, "P");
  assert.equal(record.ended, true);
});

await check("local date helpers round trip", () => {
  assert.equal(dayKey(new Date(2026, 0, 5)), "2026-01-05");
  assert.equal(dayKey(parseDay("2026-01-05")), "2026-01-05");
  assert.equal(daysUntil("2026-01-08", new Date(2026, 0, 5, 23, 30)), 3);
  assert.equal(dayKey(addDays(new Date(2026, 0, 31), 1)), "2026-02-01");
  assert.equal(dayKey(addMonths(new Date(2026, 0, 31), 1)), "2026-02-28");
  assert.equal(formatDay("2026-01-05"), "05 Jan 2026");
});

await check("every extension carries an identical copy of the kit", () => {
  execFileSync(process.execPath, [path.join(import.meta.dirname, "..", "sync.mjs"), "--check"], { stdio: "pipe" });
  const root = path.dirname(path.dirname(import.meta.dirname));
  const digest = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  const source = digest(path.join(import.meta.dirname, "..", "license.js"));
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const copy = path.join(root, entry.name, "src/lib/kit/license.js");
    if (!fs.existsSync(copy)) continue;
    assert.equal(digest(copy), source, `${entry.name} has a stale kit copy`);
  }
});

await check("the store build is free: no trial, no key, every feature open", async () => {
  assert.equal(FREE_BUILD, true, "store zips must ship unlocked");

  const store = memoryStore();
  const state = await loadState({ storage: store, productId: "P", features, now: day(2026, 12, 1) });
  assert.equal(state.licence.status, "free");
  assert.equal(state.licence.reason, "free_build");
  assert.equal(state.licence.entitlement, "pro");
  assert.deepEqual(state.licence.features, features.pro);

  const later = await loadState({ storage: store, productId: "P", features, now: day(2027, 6, 1) });
  assert.equal(later.licence.entitlement, "pro", "never drops to the capped set");

  const cancelled = evaluate({
    installAt: day(2026, 1, 1),
    record: { ok: true, cancelled: true, checkedAt: day(2026, 12, 1).toISOString() },
    now: day(2026, 12, 2),
    features,
    freeBuild: true,
  });
  assert.equal(cancelled.entitlement, "pro", "a dead licence cannot lock the free build");
});

await check("no store build mentions Gumroad or a key in its popup", () => {
  const root = path.join(import.meta.dirname, "..", "..");
  for (const slug of ["ai-limit-guard", "invoice-maker", "text-expander", "expiry-tracker", "compliance-calendar"]) {
    const dir = path.join(root, slug, "src");
    const popupHtml = fs.readFileSync(path.join(dir, "popup.html"), "utf8");
    const popupJs = fs.readFileSync(path.join(dir, "popup.js"), "utf8");
    assert.match(popupJs, /import \{ FREE_BUILD \}/, `${slug} does not import the free flag`);
    assert.match(popupJs, /FREE_BUILD/, `${slug} does not use the flag`);
    assert.equal(/Activate Pro/.test(popupHtml), false, `${slug} still shows an Activate Pro box`);
    assert.equal(/id="key"/.test(popupHtml), false, `${slug} still asks for a key`);
    assert.equal(/Gumroad/i.test(popupHtml + popupJs), false, `${slug} still mentions Gumroad in the popup`);
  }
});

console.log(`\n${checks} checks passed`);
