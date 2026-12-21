/**
 * Gumroad adapter (fastest route to a first sale; merchant of record).
 *
 * Gumroad "pings" your URL with a form-encoded POST. There is no HMAC signature on
 * the standard ping, so authentication is a secret embedded in the URL you give
 * Gumroad (e.g. /webhooks/gumroad?k=<secret>). Compare it in constant time.
 *
 * If you have configured Gumroad's optional signature, it is honoured too.
 */

import crypto from 'node:crypto';
import { planByProviderId } from '../catalog.js';

export const name = 'gumroad';

export function verify({ urlSecret, expectedSecret, rawBody, headers }) {
  if (!expectedSecret) return { ok: false, reason: 'no_secret_configured' };
  if (!urlSecret) return { ok: false, reason: 'missing_url_secret' };

  const a = Buffer.from(String(urlSecret));
  const b = Buffer.from(String(expectedSecret));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: 'secret_mismatch' };
  }

  const sig = headers && (headers['x-gumroad-signature'] || headers['X-Gumroad-Signature']);
  if (sig) {
    const expected = crypto.createHmac('sha256', String(expectedSecret)).update(rawBody).digest('hex');
    const x = Buffer.from(String(sig));
    const y = Buffer.from(expected);
    if (x.length !== y.length || !crypto.timingSafeEqual(x, y)) {
      return { ok: false, reason: 'signature_mismatch' };
    }
  }
  return { ok: true };
}

/**
 * Gumroad pings are form-encoded. Accept a parsed object of those fields.
 * Refunds arrive as a separate ping with `refunded: true`.
 */
export function normalize(fields, catalogObj) {
  if (!fields) return null;
  const email = fields.email || fields.purchaser_id || null;
  const productId = fields.product_id || fields.product_permalink || null;
  const plan = planByProviderId(catalogObj, 'gumroad', productId);

  const refunded = String(fields.refunded || '').toLowerCase() === 'true';
  const cancelled = String(fields.cancelled || '').toLowerCase() === 'true';
  const subscriptionId = fields.subscription_id || null;

  let status = 'active';
  if (refunded) status = 'refunded';
  else if (cancelled) status = 'canceled';
  else if (fields.ended_at) status = 'expired';

  const userId = fields.url_params_user_id || fields.user_id || email;
  if (!userId) return null;

  return {
    provider: name,
    eventId: fields.sale_id || fields.subscription_id || null,
    eventType: refunded ? 'refund' : cancelled ? 'cancel' : 'sale',
    userId,
    planId: plan ? plan.id : fields.plan_id || null,
    productId,
    status,
    oneTime: !subscriptionId,
    currentPeriodEnd: fields.subscription_ended_at ? new Date(fields.subscription_ended_at).toISOString() : null,
    environment: fields.test === 'true' ? 'test' : 'live',
    raw: fields,
  };
}

export function ackBody() {
  return 'ok';
}
