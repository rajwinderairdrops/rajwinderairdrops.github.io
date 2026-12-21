/**
 * Razorpay adapter (India: UPI, cards, netbanking, subscriptions).
 *
 * Authentication: `X-Razorpay-Signature` is the hex HMAC-SHA256 of the **raw**
 * request body keyed with the webhook secret. The raw bytes matter — parsing and
 * re-serialising JSON changes key order and breaks the digest.
 */

import crypto from 'node:crypto';
import { planByProviderId } from '../catalog.js';

export const name = 'razorpay';

export function verify(rawBody, headers, secret) {
  if (!secret) return { ok: false, reason: 'no_secret_configured' };
  const provided = headers['x-razorpay-signature'] || '';
  if (!provided) return { ok: false, reason: 'missing_signature' };
  const expected = crypto.createHmac('sha256', String(secret)).update(rawBody).digest('hex');
  const a = Buffer.from(String(provided), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return { ok: false, reason: 'signature_mismatch' };
  return crypto.timingSafeEqual(a, b) ? { ok: true } : { ok: false, reason: 'signature_mismatch' };
}

const SUB_STATUS = {
  'subscription.activated': 'active',
  'subscription.charged': 'active',
  'subscription.resumed': 'active',
  'subscription.authenticated': 'trialing',
  'subscription.pending': 'past_due',
  'subscription.halted': 'past_due',
  'subscription.paused': 'paused',
  'subscription.cancelled': 'canceled',
  'subscription.completed': 'expired',
  'subscription.expired': 'expired',
};

export function normalize(body, catalogObj) {
  const event = String(body.event || '');
  const payload = body.payload || {};
  const sub = payload.subscription && payload.subscription.entity;
  const payment = payload.payment && payload.payment.entity;
  const refund = payload.refund && payload.refund.entity;

  const eventId =
    (body.id && String(body.id)) ||
    (sub && sub.id ? `${sub.id}:${event}` : null) ||
    (payment && payment.id ? `${payment.id}:${event}` : null) ||
    null;

  // Who this belongs to. Razorpay subscriptions carry notes we set at creation
  // time; a one-time payment carries notes on the order/payment.
  const notes = (sub && sub.notes) || (payment && payment.notes) || (refund && refund.notes) || {};
  const userId = notes.user_id || notes.userId || (sub && sub.customer_id) || (payment && payment.customer_id) || null;
  if (!userId) return null;

  const planIdFromProvider =
    (sub && sub.plan_id) || (payment && payment.plan_id) || null;
  const plan = planByProviderId(catalogObj, 'razorpay', planIdFromProvider);
  const planFromNotes = notes.plan_id || notes.planId || null;

  let status = SUB_STATUS[event] || null;
  let oneTime = false;

  if (event === 'payment.captured') {
    status = 'active';
    oneTime = true;
  } else if (event === 'refund.created') {
    status = 'refunded';
  } else if (!status) {
    // Unknown event types are acknowledged but not applied.
    return null;
  }

  const periodEnd =
    sub && sub.current_end ? new Date(Number(sub.current_end) * 1000).toISOString()
    : sub && sub.charge_at ? new Date(Number(sub.charge_at) * 1000).toISOString()
    : null;

  return {
    provider: name,
    eventId,
    eventType: event,
    userId,
    planId: plan ? plan.id : planFromNotes,
    productId: planIdFromProvider,
    status,
    oneTime,
    currentPeriodEnd: oneTime ? null : periodEnd,
    environment: 'live',
    raw: body,
  };
}

export function ackBody() {
  return JSON.stringify({ status: 'ok' });
}
