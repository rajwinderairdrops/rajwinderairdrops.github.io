import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  COMPACT_PROMPT,
  dayKey,
  emptyDay,
  estimateTokens,
  historyToCsv,
  level,
  limitFor,
  recordMessage,
  siteFromUrl,
  trimHistory,
  usedFraction,
} from "../src/lib/usage.js";
import {
  evaluate,
  featuresFor,
  needsRecheck,
  recordFromGumroad,
  TRIAL_DAYS,
} from "../src/lib/license-core.js";

const ROOT = path.resolve(import.meta.dirname, "..");
let checks = 0;
const check = (name, fn) => {
  fn();
  checks += 1;
  process.stdout.write(`ok ${name}\n`);
};

check("token estimate: english ~4 chars per token", () => {
  assert.equal(estimateTokens("hello world this is a test"), 7);
  assert.equal(estimateTokens(""), 0);
});

check("token estimate: devanagari costs more per character", () => {
  const hindi = "आधार में मोबाइल नंबर कैसे अपडेट करें";
  const latin = "a".repeat(hindi.length);
  assert.ok(estimateTokens(hindi) > estimateTokens(latin));
});

check("dayKey is local YYYY-MM-DD", () => {
  assert.match(dayKey(new Date(2026, 11, 30, 23, 59)), /^2026-12-30$/);
});

check("siteFromUrl maps the four supported hosts", () => {
  assert.equal(siteFromUrl("https://chatgpt.com/c/123"), "chatgpt");
  assert.equal(siteFromUrl("https://chat.openai.com/"), "chatgpt");
  assert.equal(siteFromUrl("https://claude.ai/chat/1"), "claude");
  assert.equal(siteFromUrl("https://gemini.google.com/app"), "gemini");
  assert.equal(siteFromUrl("https://example.com"), null);
  assert.equal(siteFromUrl("not a url"), null);
});

check("recordMessage counts messages and tokens per site", () => {
  const now = new Date(2026, 11, 30, 10, 0);
  const day1 = recordMessage(emptyDay(dayKey(now)), { site: "chatgpt", tokens: 12, at: now });
  const day2 = recordMessage(day1, { site: "chatgpt", tokens: 8, at: now });
  assert.equal(day2.messages, 2);
  assert.equal(day2.tokens, 20);
  assert.equal(day2.sites.chatgpt.messages, 2);
  assert.equal(day1.messages, 1, "input must not be mutated");
});

check("recordMessage starts a new bucket on a new day", () => {
  const day1 = recordMessage(emptyDay("2026-12-29"), {
    site: "claude",
    tokens: 5,
    at: new Date(2026, 11, 29, 23, 0),
  });
  const day2 = recordMessage(day1, { site: "claude", tokens: 5, at: new Date(2026, 11, 30, 1, 0) });
  assert.equal(day2.day, "2026-12-30");
  assert.equal(day2.messages, 1);
});

check("limitFor reads presets and Pro custom limits", () => {
  assert.equal(limitFor({}, "chatgpt"), 25);
  assert.equal(limitFor({ plans: { chatgpt: "plus" } }, "chatgpt"), 160);
  assert.equal(limitFor({ plans: { claude: "pro" } }, "claude"), 300);
  assert.equal(limitFor({ plans: { chatgpt: "plus" }, customLimits: { chatgpt: 80 } }, "chatgpt"), 80);
});

check("level boundaries: 79 ok, 80 warn, 100 over", () => {
  assert.equal(level(0.79), "ok");
  assert.equal(level(0.8), "warn");
  assert.equal(level(0.99), "warn");
  assert.equal(level(1), "over");
});

check("usedFraction divides by the site limit", () => {
  const day = recordMessage(emptyDay(), { site: "gemini", tokens: 3 });
  assert.equal(usedFraction(day, { plans: { gemini: "free" } }, "gemini"), 1 / 50);
});

check("trimHistory keeps only the plan window", () => {
  const now = new Date(2026, 11, 30, 12, 0);
  const history = {
    "2026-12-29": emptyDay("2026-12-29"),
    "2026-11-01": emptyDay("2026-11-01"),
  };
  assert.deepEqual(Object.keys(trimHistory(history, 7, now)), ["2026-12-29"]);
  assert.deepEqual(Object.keys(trimHistory(history, 90, now)).sort(), ["2026-11-01", "2026-12-29"]);
});

check("historyToCsv has a header and one row per site", () => {
  const day = recordMessage(emptyDay("2026-12-30"), { site: "chatgpt", tokens: 9 });
  const csv = historyToCsv({ "2026-12-30": day });
  assert.deepEqual(csv.split("\n"), ["day,site,messages,tokens", "2026-12-30,chatgpt,1,9"]);
});

check("free features exclude csv and custom limits", () => {
  assert.equal(featuresFor("free").csvExport, false);
  assert.equal(featuresFor("free").customLimits, false);
  assert.equal(featuresFor("pro").csvExport, true);
  assert.equal(featuresFor("pro").historyDays, 90);
});

const now = new Date(2026, 11, 30, 12, 0);
const daysAgo = (n) => new Date(now.getTime() - n * 86400000);

check("licence: inside trial is Pro", () => {
  const state = evaluate({ installAt: daysAgo(2), record: null, now });
  assert.equal(state.status, "trial");
  assert.equal(state.entitlement, "pro");
  assert.equal(state.daysLeft, TRIAL_DAYS - 2);
});

check("licence: trial over falls back to free", () => {
  const state = evaluate({ installAt: daysAgo(8), record: null, now });
  assert.equal(state.status, "expired");
  assert.equal(state.entitlement, "free");
  assert.equal(state.features.csvExport, false);
});

check("licence: fresh verification is active Pro", () => {
  const state = evaluate({ installAt: daysAgo(40), record: { ok: true, checkedAt: daysAgo(1).toISOString() }, now });
  assert.equal(state.status, "active");
  assert.equal(state.entitlement, "pro");
});

check("licence: week old verification still active, then offline grace", () => {
  const fresh = evaluate({ installAt: daysAgo(40), record: { ok: true, checkedAt: daysAgo(6).toISOString() }, now });
  assert.equal(fresh.status, "active");
  const grace = evaluate({ installAt: daysAgo(40), record: { ok: true, checkedAt: daysAgo(10).toISOString() }, now });
  assert.equal(grace.status, "grace");
  assert.equal(grace.entitlement, "pro");
});

check("licence: stale verification past grace reverts to free", () => {
  const state = evaluate({ installAt: daysAgo(40), record: { ok: true, checkedAt: daysAgo(20).toISOString() }, now });
  assert.equal(state.status, "expired");
  assert.equal(state.entitlement, "free");
});

check("licence: cancelled or ended subscription locks Pro", () => {
  const cancelled = evaluate({
    installAt: daysAgo(40),
    record: { ok: true, checkedAt: daysAgo(1).toISOString(), cancelled: true },
    now,
  });
  assert.equal(cancelled.status, "expired");
  assert.equal(cancelled.entitlement, "free");
  assert.equal(cancelled.reason, "subscription_ended");
});

check("licence: recheck only when a week has passed", () => {
  assert.equal(needsRecheck(null, now), true);
  assert.equal(needsRecheck({ checkedAt: daysAgo(2).toISOString() }, now), false);
  assert.equal(needsRecheck({ checkedAt: daysAgo(8).toISOString() }, now), true);
});

check("licence: Gumroad payload mapping keeps cancel signals", () => {
  const record = recordFromGumroad(
    { success: true, purchase: { license_key: "ABC", email: "a@b.c", subscription_cancelled_at: "2026-12-01" } },
    "prod_1",
    now,
  );
  assert.equal(record.ok, true);
  assert.equal(record.key, "ABC");
  assert.equal(record.cancelled, true);
  assert.equal(record.checkedAt, now.toISOString());
  const failed = recordFromGumroad({ success: false }, "prod_1", now);
  assert.equal(failed.ok, false);
});

check("compact prompt asks for a shape, not a summary of everything", () => {
  assert.ok(COMPACT_PROMPT.includes("under 250 words"));
  assert.ok(COMPACT_PROMPT.split("\n").length >= 7);
});

check("manifest is MV3, declares every file it points at, and stays narrow", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
  assert.equal(manifest.manifest_version, 3);
  const files = [
    manifest.background.service_worker,
    manifest.action.default_popup,
    manifest.options_ui.page,
    ...manifest.content_scripts.flatMap((c) => [...c.js, ...c.css]),
    ...Object.values(manifest.icons),
  ];
  for (const rel of files) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `missing ${rel}`);
  }
  const allowed = new Set(["storage", "alarms", "clipboardWrite", "activeTab"]);
  for (const perm of manifest.permissions) assert.ok(allowed.has(perm), `unexpected permission ${perm}`);
  for (const host of manifest.host_permissions) {
    assert.ok(
      host.startsWith("https://chatgpt.com/") ||
        host.startsWith("https://chat.openai.com/") ||
        host.startsWith("https://claude.ai/") ||
        host.startsWith("https://gemini.google.com/") ||
        host.startsWith("https://api.gumroad.com/"),
      `unexpected host ${host}`,
    );
  }
});

check("content script is a classic script (no import statements)", () => {
  const src = fs.readFileSync(path.join(ROOT, "src/content.js"), "utf8");
  assert.ok(!/^\s*import\s/m.test(src), "content scripts cannot use ES module imports");
  assert.ok(src.includes("chrome.runtime.sendMessage"));
});

check("no remote code and no eval in the shipped scripts", () => {
  for (const rel of ["src/background.js", "src/content.js", "src/popup.js", "src/options.js"]) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.ok(!/eval\s*\(/.test(src), `${rel} uses eval`);
    assert.ok(!/new Function\s*\(/.test(src), `${rel} uses new Function`);
    for (const url of src.match(/https?:\/\/[^\s"')]+/g) || []) {
      assert.ok(
        url.startsWith("https://api.gumroad.com/") || !url.includes(".js"),
        `${rel} loads remote script ${url}`,
      );
    }
  }
});

console.log(`\n${checks} checks passed`);
