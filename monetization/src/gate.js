/**
 * Feature gating.
 *
 * Two modes, because products differ:
 *
 *   offline — the client holds a signed licence and verifies it locally. No network,
 *             no server call, works on a plane. Best for desktop apps and extensions.
 *   online  — the server looks up the customer's subscription on every request.
 *             Best for SaaS, where you also want to enforce limits server-side.
 *
 * Both return the same shape so calling code does not care which is in use.
 */

import { verifyLicense } from './license.js';
import { resolveEntitlements, freeTier, denyReason } from './entitlements.js';

export function createGate({ catalog, publicKeyPem, store = null, headerName = 'authorization' }) {
  /** Extract a licence token from common header shapes. */
  function tokenFrom(headers) {
    const raw = headers[headerName] || headers['x-license-key'] || '';
    const value = String(raw).trim();
    if (!value) return null;
    if (/^license\s+/i.test(value)) return value.replace(/^license\s+/i, '').trim();
    if (/^bearer\s+/i.test(value)) return value.replace(/^bearer\s+/i, '').trim();
    return value;
  }

  /** Offline check: verify the licence and read its claims. */
  function checkOffline(headers, entitlement, now = new Date()) {
    const token = tokenFrom(headers);
    if (!token) {
      return { allowed: false, reason: 'no_license', entitlements: freeTier(catalog).entitlements, planId: 'free' };
    }
    const result = verifyLicense(token, publicKeyPem, { now });
    if (!result.valid) {
      return { allowed: false, reason: `invalid_license:${result.reason}`, entitlements: [], planId: null };
    }
    const ent = Array.isArray(result.payload.ent) ? result.payload.ent : [];
    if (store && store.isRevoked(result.payload.lid)) {
      return { allowed: false, reason: 'license_revoked', entitlements: [], planId: result.payload.plan };
    }
    const allowed = entitlement ? ent.includes(entitlement) : true;
    return {
      allowed,
      reason: allowed ? null : `missing:${entitlement}`,
      entitlements: ent,
      planId: result.payload.plan,
      expiresAt: result.payload.exp ? new Date(result.payload.exp * 1000).toISOString() : null,
      licenseId: result.payload.lid,
    };
  }

  /** Online check: read the stored subscription for this user. */
  function checkOnline(userId, entitlement, now = new Date()) {
    if (!store) return { allowed: false, reason: 'no_store_configured', entitlements: [] };
    if (!userId) return { allowed: false, reason: 'no_user_id', entitlements: freeTier(catalog).entitlements };
    const record = store.getSubscription(userId);
    const resolved = record ? resolveEntitlements(record, catalog, now) : freeTier(catalog);
    const denied = denyReason(resolved, entitlement);
    return {
      allowed: !denied,
      reason: denied,
      entitlements: resolved.entitlements,
      planId: resolved.planId,
      expiresAt: resolved.expiresAt,
      limits: resolved.limits || {},
    };
  }

  /**
   * Express/Connect-style middleware. Attaches `req.entitlements` and calls
   * next() when allowed, otherwise responds 402 (payment required) — not 403,
   * because the correct client behaviour is "show an upgrade prompt".
   */
  function middleware(entitlement, { mode = 'online', userIdHeader = 'x-user-id' } = {}) {
    return (req, res, next) => {
      const result =
        mode === 'offline'
          ? checkOffline(req.headers, entitlement)
          : checkOnline(req.headers[userIdHeader] || req.userId, entitlement);

      req.entitlements = result;
      if (result.allowed) return next();

      res.statusCode = 402;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'payment_required', reason: result.reason, entitlements: result.entitlements }));
    };
  }

  return { checkOffline, checkOnline, middleware, tokenFrom };
}

/** Count usage against a plan limit. Returns null when unlimited. */
export function remaining(limitValue, used) {
  if (limitValue === null || limitValue === undefined) return null;
  return Math.max(0, Number(limitValue) - Number(used || 0));
}
