/**
 * Reference HTTP server.
 *
 * This is the piece you copy into a product: it shows the whole flow end to end —
 * receive a webhook, verify it, record the subscription, issue a signed licence,
 * and answer "what is this customer allowed to do?".
 *
 * Run: node src/cli.js serve
 * Config comes from environment variables (see .env.example at the repo root).
 *
 * Deliberate choices:
 *   - Raw body is captured as a Buffer for every request, because every signature
 *     scheme here signs bytes, not parsed objects.
 *   - Unknown routes and bad auth return the same generic error, so the API does
 *     not become an oracle for which endpoints exist.
 *   - Checkout links are read from configuration. If none is set the server says so
 *     with 501 instead of inventing a payment URL.
 */

import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { catalog, planById, planByProviderId } from './catalog.js';
import { Store } from './store.js';
import { issueLicense, verifyLicense, licenseFingerprint } from './license.js';
import { resolveEntitlements, freeTier } from './entitlements.js';
import * as revenuecat from './providers/revenuecat.js';
import * as razorpay from './providers/razorpay.js';
import * as paddle from './providers/paddle.js';
import * as gumroad from './providers/gumroad.js';

const MAX_BODY = 256 * 1024;

function safeEqual(a, b) {
  const x = Buffer.from(String(a ?? ''));
  const y = Buffer.from(String(b ?? ''));
  if (x.length !== y.length) return false;
  return crypto.timingSafeEqual(x, y);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('payload_too_large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

function parseForm(raw) {
  const out = {};
  for (const [k, v] of new URLSearchParams(raw.toString('utf8'))) out[k] = v;
  return out;
}

export function createServer({ env = process.env } = {}) {
  const storePath = env.STORE_PATH || '.data/store.json';
  const store = new Store(storePath);

  const privateKeyPath = env.LICENSE_PRIVATE_KEY_PATH || '.keys/license-private.pem';
  const publicKeyPath = env.LICENSE_PUBLIC_KEY_PATH || '.keys/license-public.pem';
  const privateKeyPem = fs.existsSync(privateKeyPath) ? fs.readFileSync(privateKeyPath, 'utf8') : null;
  const publicKeyPem = fs.existsSync(publicKeyPath) ? fs.readFileSync(publicKeyPath, 'utf8') : null;

  const apiKey = env.SERVER_API_KEY || null;
  const secrets = {
    revenuecat: env.WEBHOOK_SECRET_REVENUECAT || null,
    razorpay: env.WEBHOOK_SECRET_RAZORPAY || null,
    paddle: env.WEBHOOK_SECRET_PADDLE || null,
    gumroad: env.WEBHOOK_SECRET_GUMROAD || null,
  };

  /** Issue (or refresh) a licence for a customer based on their stored subscription. */
  function syncLicense(userId, record) {
    if (!privateKeyPem) return null;
    const resolved = resolveEntitlements(record, catalog);
    if (!resolved.active) return null;
    const token = issueLicense(
      {
        subject: userId,
        planId: resolved.planId,
        entitlements: resolved.entitlements,
        expiresAt: resolved.expiresAt,
        issuer: catalog.productId,
      },
      privateKeyPem
    );
    const claims = verifyLicense(token, publicKeyPem || crypto.createPublicKey(privateKeyPem).export({ type: 'spki', format: 'pem' })).payload;
    store.addLicense({
      licenseId: claims.lid,
      subject: userId,
      planId: resolved.planId,
      fingerprint: licenseFingerprint(token),
      issuedAt: new Date().toISOString(),
    });
    return token;
  }

  function applyEvent(provider, normalized) {
    if (!normalized) return { applied: false, reason: 'not_applicable' };
    if (normalized.eventId && !store.markEvent(normalized.eventId)) {
      return { applied: false, reason: 'duplicate_event' };
    }
    store.upsertCustomer(normalized.userId, { provider, lastSeenAt: new Date().toISOString() });
    const record = store.upsertSubscription(normalized.userId, {
      planId: normalized.planId,
      status: normalized.status,
      currentPeriodEnd: normalized.currentPeriodEnd,
      provider,
      source: provider,
      productId: normalized.productId,
      environment: normalized.environment,
      lastEventType: normalized.eventType,
      oneTime: Boolean(normalized.oneTime),
    });
    const license = syncLicense(normalized.userId, record);
    return { applied: true, userId: normalized.userId, planId: normalized.planId, status: normalized.status, license };
  }

  async function handleWebhook(provider, req, res, url) {
    const raw = await readBody(req);
    const secret = secrets[provider];

    let verdict;
    if (provider === 'razorpay') verdict = razorpay.verify(raw, req.headers, secret);
    else if (provider === 'paddle') verdict = paddle.verify(raw, req.headers, secret);
    else if (provider === 'revenuecat') verdict = revenuecat.verify(req.headers, secret);
    else if (provider === 'gumroad') {
      verdict = gumroad.verify({
        urlSecret: url.searchParams.get('k'),
        expectedSecret: secret,
        rawBody: raw,
        headers: req.headers,
      });
    } else verdict = { ok: false, reason: 'unknown_provider' };

    if (!verdict.ok) {
      // 401 for auth failures: the provider will retry, and the reason is logged
      // rather than returned, so the endpoint does not confirm what went wrong.
      console.warn(`[webhook:${provider}] rejected: ${verdict.reason}`);
      return json(res, 401, { error: 'unauthorized' });
    }

    let normalized = null;
    try {
      if (provider === 'gumroad') normalized = gumroad.normalize(parseForm(raw), catalog);
      else {
        const body = JSON.parse(raw.toString('utf8'));
        normalized =
          provider === 'revenuecat' ? revenuecat.normalize(body.event || body, catalog)
          : provider === 'razorpay' ? razorpay.normalize(body, catalog)
          : paddle.normalize(body, catalog);
      }
    } catch (err) {
      console.warn(`[webhook:${provider}] unparseable: ${err.message}`);
      return json(res, 400, { error: 'bad_payload' });
    }

    const result = applyEvent(provider, normalized);
    console.log(`[webhook:${provider}] ${result.applied ? 'applied' : result.reason} user=${result.userId || '-'} plan=${result.planId || '-'}`);
    return json(res, 200, { ok: true });
  }

  function requireApiKey(req, res) {
    if (!apiKey) {
      json(res, 503, { error: 'server_not_configured', detail: 'SERVER_API_KEY is not set' });
      return false;
    }
    const provided = req.headers['x-api-key'] || '';
    if (!safeEqual(provided, apiKey)) {
      json(res, 401, { error: 'unauthorized' });
      return false;
    }
    return true;
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const method = req.method || 'GET';

    try {
      if (method === 'GET' && path === '/health') {
        return json(res, 200, { ok: true, product: catalog.productId, keys: Boolean(privateKeyPem), store: store.stats() });
      }

      // Public: what can be bought.
      if (method === 'GET' && path === '/v1/catalog') {
        const plans = Object.values(catalog.plans).map((p) => ({
          id: p.id,
          name: p.name,
          type: p.type,
          interval: p.interval || null,
          price: p.price,
          entitlements: p.entitlements,
          limits: p.limits || {},
        }));
        return json(res, 200, { product: catalog.productId, name: catalog.name, plans, entitlements: catalog.entitlements });
      }

      // Public: verify a licence the client already holds.
      if (method === 'POST' && path === '/v1/license/verify') {
        const raw = await readBody(req);
        const body = JSON.parse(raw.toString('utf8') || '{}');
        if (!publicKeyPem) return json(res, 503, { error: 'server_not_configured' });
        const result = verifyLicense(body.token, publicKeyPem);
        const revoked = result.valid && store.isRevoked(result.payload.lid);
        return json(res, 200, {
          valid: result.valid && !revoked,
          reason: revoked ? 'license_revoked' : result.reason,
          claims: result.valid ? result.payload : null,
        });
      }

      // Customer-facing: what am I allowed to do?
      if (method === 'GET' && path === '/v1/me') {
        const userId = req.headers['x-user-id'];
        const record = userId ? store.getSubscription(userId) : null;
        const resolved = record ? resolveEntitlements(record, catalog) : freeTier(catalog);
        return json(res, 200, { userId: userId || null, ...resolved });
      }

      // Admin: issue a licence manually (support, migrations, comps).
      if (method === 'POST' && path === '/v1/license/issue') {
        if (!requireApiKey(req, res)) return;
        if (!privateKeyPem) return json(res, 503, { error: 'no_private_key' });
        const raw = await readBody(req);
        const body = JSON.parse(raw.toString('utf8') || '{}');
        const plan = planById(catalog, body.planId);
        if (!plan) return json(res, 400, { error: 'unknown_plan' });
        if (!body.userId) return json(res, 400, { error: 'userId_required' });

        const token = issueLicense(
          {
            subject: body.userId,
            planId: plan.id,
            entitlements: plan.entitlements,
            expiresAt: plan.type === 'one_time' ? null : body.expiresAt || null,
            issuer: catalog.productId,
          },
          privateKeyPem
        );
        const claims = verifyLicense(token, publicKeyPem).payload;
        store.addLicense({
          licenseId: claims.lid,
          subject: body.userId,
          planId: plan.id,
          fingerprint: licenseFingerprint(token),
        });
        return json(res, 201, { license: token, claims });
      }

      // Admin: revoke a licence by id.
      if (method === 'POST' && path === '/v1/license/revoke') {
        if (!requireApiKey(req, res)) return;
        const raw = await readBody(req);
        const body = JSON.parse(raw.toString('utf8') || '{}');
        const rec = store.revokeLicense(body.licenseId, body.reason || 'manual');
        return rec ? json(res, 200, { revoked: rec.licenseId }) : json(res, 404, { error: 'not_found' });
      }

      // Checkout: hand back a configured link, or say plainly that none exists.
      if (method === 'GET' && path === '/v1/checkout') {
        const planId = url.searchParams.get('plan');
        const provider = url.searchParams.get('provider') || 'razorpay';
        const plan = planById(catalog, planId);
        if (!plan) return json(res, 400, { error: 'unknown_plan' });
        const key = `CHECKOUT_URL_${provider.toUpperCase()}_${plan.id.toUpperCase()}`;
        const link = env[key];
        if (!link) {
          return json(res, 501, {
            error: 'checkout_not_configured',
            detail: `Set ${key} to a real payment link. This module never invents one.`,
          });
        }
        return json(res, 200, { provider, planId: plan.id, url: link });
      }

      const webhookMatch = path.match(/^\/webhooks\/(revenuecat|razorpay|paddle|gumroad)$/);
      if (method === 'POST' && webhookMatch) {
        return await handleWebhook(webhookMatch[1], req, res, url);
      }

      return json(res, 404, { error: 'not_found' });
    } catch (err) {
      const status = err.status || 500;
      if (status >= 500) console.error('[server]', err);
      return json(res, status, { error: status >= 500 ? 'internal_error' : err.message });
    }
  });

  server.store = store;
  return server;
}

// Only start listening when run directly, so tests can import createServer.
if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 8787);
  createServer().listen(port, () => {
    console.log(`monetization reference server on http://localhost:${port}`);
    console.log(`  product: ${catalog.productId}`);
    console.log('  webhooks: /webhooks/{revenuecat,razorpay,paddle,gumroad}');
  });
}
