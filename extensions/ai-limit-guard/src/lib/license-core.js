/**
 * Licence state machine. Pure functions so the rules can be tested without a
 * browser: trial length, offline grace, and which features each state unlocks.
 *
 * Records come from the Gumroad verify endpoint:
 *   { key, checkedAt, ok, cancelled, ended, productId }
 */

export const TRIAL_DAYS = 7;
export const RECHECK_DAYS = 7;
export const OFFLINE_GRACE_DAYS = 7;

export const FEATURES = {
  free: { historyDays: 7, csvExport: false, customLimits: false, compactor: true, sites: 3 },
  pro: { historyDays: 90, csvExport: true, customLimits: true, compactor: true, sites: 3 },
};

export function featuresFor(entitlement) {
  return entitlement === "pro" ? FEATURES.pro : FEATURES.free;
}

function daysBetween(a, b) {
  return (b.getTime() - a.getTime()) / 86400000;
}

/**
 * @param {object} input
 * @param {Date|null} input.installAt   first run
 * @param {object|null} input.record    last verify result, if any
 * @param {Date} input.now
 * @returns {{status:"trial"|"active"|"grace"|"expired"|"invalid", daysLeft:number,
 *            entitlement:"free"|"pro", features:object, reason:string}}
 */
export function evaluate({ installAt, record, now = new Date() }) {
  const trialStart = installAt instanceof Date ? installAt : now;
  const trialLeft = TRIAL_DAYS - daysBetween(trialStart, now);

  if (record && record.ok) {
    if (record.cancelled || record.ended) {
      return {
        status: "expired",
        daysLeft: 0,
        entitlement: "free",
        features: featuresFor("free"),
        reason: "subscription_ended",
      };
    }
    const checkedAt = record.checkedAt ? new Date(record.checkedAt) : now;
    const sinceCheck = daysBetween(checkedAt, now);
    if (sinceCheck <= RECHECK_DAYS) {
      return {
        status: "active",
        daysLeft: Math.max(0, Math.round(RECHECK_DAYS - sinceCheck)),
        entitlement: "pro",
        features: featuresFor("pro"),
        reason: "verified",
      };
    }
    if (sinceCheck <= RECHECK_DAYS + OFFLINE_GRACE_DAYS) {
      return {
        status: "grace",
        daysLeft: Math.max(0, Math.round(RECHECK_DAYS + OFFLINE_GRACE_DAYS - sinceCheck)),
        entitlement: "pro",
        features: featuresFor("pro"),
        reason: "offline_grace",
      };
    }
    return {
      status: "expired",
      daysLeft: 0,
      entitlement: "free",
      features: featuresFor("free"),
      reason: "recheck_overdue",
    };
  }

  if (trialLeft > 0) {
    return {
      status: "trial",
      daysLeft: Math.ceil(trialLeft),
      entitlement: "pro",
      features: featuresFor("pro"),
      reason: "trial",
    };
  }

  return {
    status: "expired",
    daysLeft: 0,
    entitlement: "free",
    features: featuresFor("free"),
    reason: "trial_over",
  };
}

/** Should we hit the network now? Keeps the licence API to one call a week. */
export function needsRecheck(record, now = new Date()) {
  if (!record || !record.checkedAt) return true;
  return daysBetween(new Date(record.checkedAt), now) >= RECHECK_DAYS;
}

/** Map a Gumroad verify payload onto our record shape. */
export function recordFromGumroad(payload, productId, now = new Date()) {
  const purchase = (payload && payload.purchase) || {};
  return {
    key: purchase.license_key || (payload && payload.license_key) || "",
    productId,
    checkedAt: now.toISOString(),
    ok: Boolean(payload && payload.success),
    cancelled: Boolean(purchase.subscription_cancelled_at),
    ended: Boolean(purchase.subscription_ended_at),
    email: purchase.email || "",
    price: purchase.price || null,
  };
}
