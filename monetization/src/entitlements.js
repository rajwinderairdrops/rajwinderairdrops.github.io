/**
 * Entitlement resolution.
 *
 * A subscription's raw status is a provider concept. What the product needs to
 * know is: which capabilities are live right now. That translation happens here,
 * once, so every provider behaves the same way.
 */

import { entitlementsFor, planById } from './catalog.js';

/** Statuses that grant access outright. */
const ACTIVE = new Set(['active', 'trialing']);

/**
 * Statuses that keep access until the period ends. A customer who cancels has
 * paid until the end of the term; taking access away immediately is both wrong
 * and a support ticket.
 */
const ACCESS_UNTIL_EXPIRY = new Set(['canceled', 'cancelled', 'past_due', 'paused', 'on_hold']);

/** Statuses that revoke access immediately. */
const REVOKED = new Set(['expired', 'refunded', 'revoked', 'disputed', 'chargeback']);

/**
 * @param {object} record  normalised subscription record
 *   { planId, status, currentPeriodEnd (ISO|null), source, productId, environment }
 * @param {object} catalogObj
 * @param {Date}   [now]
 */
export function resolveEntitlements(record, catalogObj, now = new Date()) {
  const plan = planById(catalogObj, record.planId);
  if (!plan) {
    return {
      active: false,
      planId: null,
      entitlements: [],
      reason: 'unknown_plan',
      source: record.source || null,
      expiresAt: null,
    };
  }

  const status = String(record.status || '').toLowerCase();
  const expiresAt = record.currentPeriodEnd ? new Date(record.currentPeriodEnd) : null;
  const expired = expiresAt ? expiresAt.getTime() <= now.getTime() : false;

  // A one-time purchase does not expire. Only an explicit revoke removes it.
  if (plan.type === 'one_time') {
    const revoked = REVOKED.has(status);
    return {
      active: !revoked,
      planId: plan.id,
      entitlements: revoked ? [] : [...plan.entitlements],
      reason: revoked ? `revoked:${status}` : 'one_time_purchase',
      source: record.source || null,
      expiresAt: null,
    };
  }

  if (REVOKED.has(status)) {
    return {
      active: false,
      planId: plan.id,
      entitlements: [],
      reason: `revoked:${status}`,
      source: record.source || null,
      expiresAt: record.currentPeriodEnd || null,
    };
  }

  if (ACTIVE.has(status) && !expired) {
    return {
      active: true,
      planId: plan.id,
      entitlements: [...plan.entitlements],
      reason: `status:${status}`,
      source: record.source || null,
      expiresAt: record.currentPeriodEnd || null,
    };
  }

  if (ACCESS_UNTIL_EXPIRY.has(status) && !expired) {
    return {
      active: true,
      planId: plan.id,
      entitlements: [...plan.entitlements],
      reason: `grace:${status}`,
      source: record.source || null,
      expiresAt: record.currentPeriodEnd || null,
    };
  }

  return {
    active: false,
    planId: plan.id,
    entitlements: [],
    reason: expired ? 'period_ended' : `status:${status}`,
    source: record.source || null,
    expiresAt: record.currentPeriodEnd || null,
  };
}

/** Free-tier entitlements, used when a customer has no subscription at all. */
export function freeTier(catalogObj) {
  const plan = Object.values(catalogObj.plans).find((p) => p.type === 'free');
  return {
    active: true,
    planId: plan ? plan.id : null,
    entitlements: plan ? [...plan.entitlements] : [],
    limits: plan ? plan.limits || {} : {},
    reason: 'free_tier',
    source: null,
    expiresAt: null,
  };
}

/** Merge several records (e.g. an active sub plus a lifetime purchase). */
export function resolveAll(records, catalogObj, now = new Date()) {
  const resolved = records.map((r) => resolveEntitlements(r, catalogObj, now));
  const active = resolved.filter((r) => r.active);
  if (!active.length) return freeTier(catalogObj);

  const planIds = active.map((r) => r.planId);
  const entitlements = entitlementsFor(catalogObj, planIds);
  const expiries = active
    .map((r) => (r.expiresAt ? new Date(r.expiresAt).getTime() : null))
    .filter((t) => t !== null);

  // If any active record never expires (lifetime), the union never expires.
  const expiresAt = expiries.length === active.length ? new Date(Math.max(...expiries)).toISOString() : null;

  const limits = {};
  for (const id of planIds) {
    const plan = planById(catalogObj, id);
    if (!plan) continue;
    for (const [k, v] of Object.entries(plan.limits || {})) {
      if (v === null || limits[k] === null) limits[k] = null;
      else limits[k] = Math.max(limits[k] ?? 0, v);
    }
  }

  return {
    active: true,
    planId: planIds[0],
    plans: planIds,
    entitlements: [...entitlements],
    limits,
    reason: active.map((r) => r.reason).join('+'),
    source: active[0].source,
    expiresAt,
  };
}

export function hasEntitlement(resolved, entitlement) {
  return Array.isArray(resolved.entitlements) && resolved.entitlements.includes(entitlement);
}

/** Throw-free check used by gates: returns null when allowed, else a reason. */
export function denyReason(resolved, entitlement) {
  if (!resolved) return 'no_entitlement_record';
  if (!resolved.active) return resolved.reason || 'inactive';
  if (!hasEntitlement(resolved, entitlement)) return `missing:${entitlement}`;
  return null;
}
