/**
 * Shared licence gate for every extension in this repo.
 *
 * Source of truth. `node extensions/kit/sync.mjs` copies this file into each
 * extension's `src/lib/kit/` so an unpacked load works without a build step,
 * and `extensions/kit/test.js` fails if a copy drifts.
 *
 * Pure rules first, then thin runtime helpers that take a storage adapter, so
 * everything is testable in node with a Map.
 */

/**
 * Store releases ship free: every feature is open and nothing ever calls Gumroad.
 * The trial and licence machinery below stays intact and tested, so a direct-sale
 * build only has to flip this one constant.
 */
export const FREE_BUILD = true;

export const TRIAL_DAYS = 7;
export const RECHECK_DAYS = 7;
export const OFFLINE_GRACE_DAYS = 7;
export const GUMROAD_VERIFY = "https://api.gumroad.com/v2/licenses/verify";

function daysBetween(a, b) {
  return (b.getTime() - a.getTime()) / 86400000;
}

/**
 * @param {object} input
 * @param {Date|null} input.installAt
 * @param {object|null} input.record   last verify result
 * @param {Date} input.now
 * @param {{free:object, pro:object}} input.features per-product feature flags
 */
export function evaluate({ installAt, record, now = new Date(), features, freeBuild = false }) {
  const trialStart = installAt instanceof Date ? installAt : now;
  const trialLeft = TRIAL_DAYS - daysBetween(trialStart, now);
  const out = (status, daysLeft, entitlement, reason) => ({
    status,
    daysLeft: Math.max(0, Math.round(daysLeft)),
    entitlement,
    reason,
    features: features[entitlement],
  });

  if (freeBuild) return out("free", 0, "pro", "free_build");
  if (record && record.ok) {
    if (record.cancelled || record.ended) return out("expired", 0, "free", "subscription_ended");
    const checkedAt = record.checkedAt ? new Date(record.checkedAt) : now;
    const since = daysBetween(checkedAt, now);
    if (since <= RECHECK_DAYS) return out("active", RECHECK_DAYS - since, "pro", "verified");
    if (since <= RECHECK_DAYS + OFFLINE_GRACE_DAYS) {
      return out("grace", RECHECK_DAYS + OFFLINE_GRACE_DAYS - since, "pro", "offline_grace");
    }
    return out("expired", 0, "free", "recheck_overdue");
  }

  if (trialLeft > 0) return out("trial", Math.ceil(trialLeft), "pro", "trial");
  return out("expired", 0, "free", "trial_over");
}

export function needsRecheck(record, now = new Date()) {
  if (!record || !record.checkedAt) return true;
  return daysBetween(new Date(record.checkedAt), now) >= RECHECK_DAYS;
}

export function recordFromGumroad(payload, productId, now = new Date()) {
  const purchase = (payload && payload.purchase) || {};
  return {
    key: purchase.license_key || "",
    productId,
    checkedAt: now.toISOString(),
    ok: Boolean(payload && payload.success),
    cancelled: Boolean(purchase.subscription_cancelled_at),
    ended: Boolean(purchase.subscription_ended_at),
    price: purchase.price ?? null,
  };
}

/** Key shape check before spending a network call. Gumroad uses 4 groups of 8. */
export function looksLikeKey(key) {
  return /^[0-9A-Za-z]{8}(-[0-9A-Za-z]{8}){3}$/.test(String(key || "").trim());
}

/**
 * @param {object} input
 * @param {string} input.key
 * @param {string} input.productId
 * @param {Function} [input.fetchImpl]
 */
export async function verifyKey({ key, productId, fetchImpl = fetch, now = new Date() }) {
  const trimmed = String(key || "").trim();
  if (!looksLikeKey(trimmed)) return { ok: false, message: "key_format" };
  const body = new URLSearchParams({
    product_id: productId,
    license_key: trimmed,
    increment_uses_count: "false",
  });
  let payload;
  try {
    const res = await fetchImpl(GUMROAD_VERIFY, {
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
  const record = recordFromGumroad(payload, productId, now);
  record.key = trimmed;
  return { ok: true, record };
}

/** Minimal storage surface: async get(keys)->object, async set(obj). */
export async function loadState({ storage, productId, features, now = new Date(), freeBuild = FREE_BUILD }) {
  const stored = await storage.get(["installAt", "license"]);
  let installAt = stored.installAt ? new Date(stored.installAt) : null;
  if (!installAt) {
    installAt = now;
    await storage.set({ installAt: installAt.toISOString() });
  }
  const licence = evaluate({ installAt, record: stored.license || null, now, features, freeBuild });
  return { installAt, record: stored.license || null, productId, licence };
}

export async function activate({ storage, key, productId, features, now = new Date(), fetchImpl, freeBuild = FREE_BUILD }) {
  const res = await verifyKey({ key, productId, now, fetchImpl });
  if (!res.ok) return res;
  await storage.set({ license: res.record });
  const stored = await storage.get(["installAt"]);
  const installAt = stored.installAt ? new Date(stored.installAt) : now;
  return {
    ok: true,
    record: res.record,
    licence: evaluate({ installAt, record: res.record, now, features, freeBuild }),
  };
}
