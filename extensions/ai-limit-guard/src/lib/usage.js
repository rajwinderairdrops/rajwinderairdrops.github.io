/**
 * Pure usage maths. No DOM, no chrome.* — so it can be tested in node.
 *
 * Every number here is an estimate made in the browser from text the user has
 * already typed. Nothing is sent anywhere and no site API is called, so the
 * meter can never be more accurate than the text it can see. The UI says so.
 */

export const SITES = {
  chatgpt: { label: "ChatGPT", host: "chatgpt.com", accent: "#10a37f" },
  claude: { label: "Claude", host: "claude.ai", accent: "#d97757" },
  gemini: { label: "Gemini", host: "gemini.google.com", accent: "#4285f4" },
};

/** Default daily message allowance per plan, taken from each vendor's published plan pages. */
export const PLAN_PRESETS = {
  chatgpt: {
    free: 25,
    plus: 160,
    pro: 1000,
  },
  claude: {
    free: 30,
    pro: 300,
  },
  gemini: {
    free: 50,
    ai_pro: 300,
  },
};

/** Rough token estimate: Latin text runs ~4 chars/token, Devanagari ~2.5. */
export function estimateTokens(text) {
  const clean = String(text || "").trim();
  if (!clean) return 0;
  const devanagari = (clean.match(/[\u0900-\u097F]/g) || []).length;
  const latin = clean.length - devanagari;
  const tokens = latin / 4 + devanagari / 2.5;
  return Math.max(1, Math.round(tokens));
}

/** Local calendar day, because limits reset at the user's midnight, not UTC. */
export function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function siteFromUrl(url) {
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    return null;
  }
  if (host === "chatgpt.com" || host === "chat.openai.com") return "chatgpt";
  if (host === "claude.ai") return "claude";
  if (host === "gemini.google.com") return "gemini";
  return null;
}

export function emptyDay(key = dayKey()) {
  return { day: key, sites: {}, messages: 0, tokens: 0 };
}

/** Add one sent message to a day bucket. Returns a new object, never mutates. */
export function recordMessage(day, { site, tokens = 0, at = new Date() }) {
  if (!site) throw new Error("recordMessage needs a site");
  const base = day && day.day === dayKey(at) ? day : emptyDay(dayKey(at));
  const siteBucket = base.sites[site] || { messages: 0, tokens: 0 };
  return {
    day: base.day,
    messages: base.messages + 1,
    tokens: base.tokens + tokens,
    sites: {
      ...base.sites,
      [site]: { messages: siteBucket.messages + 1, tokens: siteBucket.tokens + tokens },
    },
  };
}

export function limitFor(settings, site) {
  const custom = settings && settings.customLimits && settings.customLimits[site];
  if (Number.isFinite(custom) && custom > 0) return custom;
  const preset = PLAN_PRESETS[site] || { free: 25 };
  const plan = (settings && settings.plans && settings.plans[site]) || "free";
  return preset[plan] || preset.free || 25;
}

/** 0..1+ fraction of the daily allowance used. */
export function usedFraction(day, settings, site) {
  const limit = limitFor(settings, site);
  const used = (day && day.sites && day.sites[site] && day.sites[site].messages) || 0;
  return limit > 0 ? used / limit : 0;
}

export const WARN_AT = 0.8;
export const ALERT_AT = 1;

/** "ok" until 80%, "warn" until 100%, "over" after that. */
export function level(fraction) {
  if (fraction >= ALERT_AT) return "over";
  if (fraction >= WARN_AT) return "warn";
  return "ok";
}

/** History trimmed to the plan's window; free keeps 7 days, pro keeps 90. */
export function trimHistory(history, keepDays, now = new Date()) {
  const cutoff = new Date(now.getTime() - keepDays * 86400000);
  const out = {};
  for (const [key, value] of Object.entries(history || {})) {
    if (new Date(`${key}T00:00:00`) >= cutoff) out[key] = value;
  }
  return out;
}

/** CSV of the kept history, one row per day and site. */
export function historyToCsv(history) {
  const rows = [["day", "site", "messages", "tokens"]];
  for (const key of Object.keys(history || {}).sort()) {
    const day = history[key];
    for (const [site, bucket] of Object.entries(day.sites || {})) {
      rows.push([key, site, String(bucket.messages), String(bucket.tokens)]);
    }
  }
  return rows.map((r) => r.join(",")).join("\n");
}

/** The prompt the compactor copies. Plain text so it works in any chat box. */
export const COMPACT_PROMPT = [
  "Compact this conversation for me so I can continue in a fresh chat.",
  "Reply with a brief in this exact shape, and nothing else:",
  "1. Goal, two lines.",
  "2. Decisions already made, bullet list.",
  "3. Facts, numbers, names and links I must keep, bullet list.",
  "4. Open questions, bullet list.",
  "5. The next single action.",
  "Keep it under 250 words. Do not add commentary.",
].join("\n");
