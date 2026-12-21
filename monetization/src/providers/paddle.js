/**
 * Paddle adapter (merchant of record — the international route for an Indian seller).
 *
 * Authentication: `Paddle-Signature: ts=<unix>;h1=<hex>` where h1 is the
 * HMAC-SHA256 of `${ts}:${rawBody}` keyed with the notification secret.
 *
 * The timestamp is part of the signed string, which is why we also enforce a
 * tolerance window: without it, a captured request could be replayed forever.
 */

import crypto from 'node:crypto';
import { planByProviderId } from '../catalog.js';

export const name = 'paddle';
export const DEFAULT_TOLERANCE_SECONDS = 300;

function parseSignature(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const [k, v] = part.split('=');
    if (k && v) out[k.trim()] = v.trim();
  }
  return out;
}

export function verify(rawBody, headers, secret, { now = new Date(), tolerance = DEFAULT_TOLERANCE_SECONDS } = {}) {
  if (!secret) return { ok: false, reason: 'no_secret_configured' };
  const header = headers['paddle-signature'] || '';
  const { ts, h1 } = parseSignature(header);
  if (!ts || !h1) return { ok: false, reason: 'missing_signature' };

  const age = Math.abs(Math.floor(now.getTime() / 1000) - Number(ts));
  if (!Number.isFinite(age) || age > tolerance) return { ok: false, reason: 'timestamp_out_of_tolerance' };

  const expected = crypto
    .createHmac('sha256', String(secret))
    .update(`${ts}:${rawBody}`)
    .digest('hex');

  const a = Buffer.from(h1, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return { ok: false, reason: 'signature_mismatch' };
  return crypto.timingSafeEqual(a, b) ? { ok: true } : { ok: false, reason: 'signature_mismatch' };
}

/** Build the header Paddle would send. Used by tests and the simulator. */
export function signPayload(rawBody, secret, ts = Math.floor(Date.now() / 1000)) {
  const h1 = crypto.createHmac('sha256', String(secret)).update(`${ts}:${rawBody}`).digest('hex');
  return `ts=${ts};h1=${h1}`;
}

const STATUS = {
  active: 'active',
  trialing: 'trialing',
  past_due: 'past_due',
  paused: 'paused',
  canceled: 'canceled',
};

export function normalize(body, catalogObj) {
  const eventType = String(body.event_type || '');
  const data = body.data || {};
  if (!eventType || !data.id) return null;

  const custom = data.custom_data || {};
  const userId = custom.user_id || custom.userId || data.customer_id || null;
  if (!userId) return null;

  const items = Array.isArray(data.items) ? data.items : [];
  const priceId = (items[0] && (items[0].price?.id || items[0].price_id)) || null;
  const plan = planByProviderId(catalogObj, 'paddle', priceId);

  let status = STATUS[data.status] || null;
  let oneTime = false;

  if (eventType.startsWith('transaction.')) {
    if (data.status === 'completed' && !data.subscription_id) {
      status = 'active';
      oneTime = true;
    } else if (data.status === 'completed') {
      status = 'active';
    } else if (data.status === 'refunded' || data.status === 'chargeback') {
      status = data.status;
    } else {
      return null;
    }
  }
  if (!status) return null;

  const period = data.current_billing_period || {};
  const periodEnd = period.ends_at ? new Date(period.ends_at).toISOString() : null;

  return {
    provider: name,
    eventId: body.event_id || `${data.id}:${eventType}`,
    eventType,
    userId,
    planId: plan ? plan.id : custom.plan_id || null,
    productId: priceId,
    status,
    oneTime,
    currentPeriodEnd: oneTime ? null : periodEnd,
    environment: body.notification_id ? 'live' : 'live',
    subscriptionId: data.subscription_id || (eventType.startsWith('subscription.') ? data.id : null),
    raw: body,
  };
}

export function ackBody() {
  return JSON.stringify({ received: true });
}
