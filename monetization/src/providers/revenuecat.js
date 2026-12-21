/**
 * RevenueCat adapter (iOS / Android subscriptions and one-time purchases).
 *
 * Authentication: RevenueCat sends an `Authorization` header containing the value
 * you configure in the dashboard. It is a shared secret, not an HMAC, so verify it
 * with a constant-time comparison against the raw body being irrelevant.
 *
 * Why RevenueCat for mobile: Apple and Google own the billing, so the India
 * restriction on RevenueCat's *web* billing engine does not apply here.
 */

import crypto from 'node:crypto';
import { planByProviderId } from '../catalog.js';

export const name = 'revenuecat';

export function verify(headers, secret) {
  if (!secret) return { ok: false, reason: 'no_secret_configured' };
  const raw = headers['authorization'] || headers['Authorization'] || '';
  const provided = String(raw).replace(/^Bearer\s+/i, '').trim();
  const a = Buffer.from(provided);
  const b = Buffer.from(String(secret));
  if (a.length !== b.length) return { ok: false, reason: 'signature_mismatch' };
  return crypto.timingSafeEqual(a, b) ? { ok: true } : { ok: false, reason: 'signature_mismatch' };
}

const ACTIVE_TYPES = new Set(['INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE', 'UNCANCELLATION', 'SUBSCRIPTION_EXTENDED']);
const GRACE_TYPES = new Set(['BILLING_ISSUE', 'SUBSCRIPTION_PAUSED']);

/**
 * Turn a RevenueCat event into the module's normalised subscription record.
 * Returns null for events this module does not act on (e.g. TEST).
 */
export function normalize(event, catalogObj) {
  if (!event || !event.type) return null;
  const type = event.type;
  if (type === 'TEST') return null;

  const userId = event.app_user_id || null;
  if (!userId) return null;

  const productId = event.product_id || null;
  const plan = planByProviderId(catalogObj, 'revenuecat', productId);
  const periodEnd = event.expiration_at_ms ? new Date(event.expiration_at_ms).toISOString() : null;

  let status;
  if (type === 'EXPIRATION') status = 'expired';
  else if (type === 'CANCELLATION') status = 'canceled';
  else if (type === 'NON_RENEWING_PURCHASE') status = 'active';
  else if (GRACE_TYPES.has(type)) status = 'past_due';
  else if (ACTIVE_TYPES.has(type)) status = 'active';
  else status = 'active';

  const oneTime = type === 'NON_RENEWING_PURCHASE';

  return {
    provider: name,
    eventId: event.id || null,
    eventType: type,
    userId,
    planId: plan ? plan.id : null,
    productId,
    status,
    oneTime,
    currentPeriodEnd: oneTime ? null : periodEnd,
    environment: event.environment || 'PRODUCTION',
    purchasedAt: event.purchased_at_ms ? new Date(event.purchased_at_ms).toISOString() : null,
    store: event.store || null,
    raw: event,
  };
}

/** RevenueCat expects a 200 quickly; anything else is retried. */
export function ackBody() {
  return JSON.stringify({ ok: true });
}
