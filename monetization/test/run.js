/**
 * Tests for the monetization module.
 *
 * These exercise real code paths: real Ed25519 keys, real HMAC signatures, a real
 * HTTP server on a real socket. Nothing is mocked except the clock, where a test
 * is specifically about time.
 *
 * Run: node test/run.js
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

import { catalog, planById, planByProviderId } from '../src/catalog.js';
import { resolveEntitlements, resolveAll, freeTier, denyReason } from '../src/entitlements.js';
import { generateKeyPair, issueLicense, verifyLicense, decodeLicense } from '../src/license.js';
import { Store } from '../src/store.js';
import { createGate } from '../src/gate.js';
import * as revenuecat from '../src/providers/revenuecat.js';
import * as razorpay from '../src/providers/razorpay.js';
import * as paddle from '../src/providers/paddle.js';
import * as gumroad from '../src/providers/gumroad.js';
import { createServer } from '../src/server.js';

let passed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
  } catch (err) {
    failures.push({ name, error: err });
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    passed++;
  } catch (err) {
    failures.push({ name, error: err });
  }
}

const { publicKeyPem, privateKeyPem } = generateKeyPair();
const otherKeys = generateKeyPair();

// --------------------------------------------------------------- licences

test('licence: issued token verifies', () => {
  const token = issueLicense({ subject: 'u1', planId: 'pro_annual', entitlements: ['core', 'pro'] }, privateKeyPem);
  const r = verifyLicense(token, publicKeyPem);
  assert.equal(r.valid, true);
  assert.equal(r.payload.sub, 'u1');
  assert.deepEqual(r.payload.ent, ['core', 'pro']);
});

test('licence: tampered payload is rejected', () => {
  const token = issueLicense({ subject: 'u1', planId: 'free', entitlements: ['core'] }, privateKeyPem);
  const [p, payload, sig] = token.split('.');
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
  claims.ent = ['core', 'pro']; // customer tries to grant themselves pro
  const forged = `${p}.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.${sig}`;
  const r = verifyLicense(forged, publicKeyPem);
  assert.equal(r.valid, false);
  assert.equal(r.reason, 'bad_signature');
});

test('licence: signed by another key is rejected', () => {
  const token = issueLicense({ subject: 'u1', planId: 'pro', entitlements: ['pro'] }, otherKeys.privateKeyPem);
  assert.equal(verifyLicense(token, publicKeyPem).reason, 'bad_signature');
});

test('licence: expired token is rejected but still decodable', () => {
  const token = issueLicense(
    { subject: 'u1', planId: 'pro', entitlements: ['pro'], expiresAt: new Date(Date.now() - 1000).toISOString() },
    privateKeyPem
  );
  const r = verifyLicense(token, publicKeyPem);
  assert.equal(r.valid, false);
  assert.equal(r.reason, 'expired');
  assert.equal(decodeLicense(token).plan, 'pro');
});

test('licence: perpetual token has no expiry', () => {
  const token = issueLicense({ subject: 'u1', planId: 'lifetime', entitlements: ['pro'] }, privateKeyPem);
  const r = verifyLicense(token, publicKeyPem, { now: new Date('2099-01-01') });
  assert.equal(r.valid, true);
  assert.equal(r.payload.exp, null);
});

test('licence: malformed and wrong-prefix inputs fail safely', () => {
  assert.equal(verifyLicense('nonsense', publicKeyPem).reason, 'malformed');
  assert.equal(verifyLicense('hs2.abc.def', publicKeyPem).reason, 'unsupported_version');
  assert.equal(verifyLicense(null, publicKeyPem).reason, 'not_a_string');
  assert.equal(verifyLicense('hs1.!!!!.!!!!', publicKeyPem).reason, 'bad_payload');
});

test('licence: subject is required', () => {
  assert.throws(() => issueLicense({ planId: 'pro' }, privateKeyPem), /subject is required/);
});

// ------------------------------------------------------------ entitlements

const now = new Date('2026-06-01T00:00:00Z');
const future = '2026-07-01T00:00:00Z';
const past = '2026-05-01T00:00:00Z';

test('entitlements: active subscription grants its entitlements', () => {
  const r = resolveEntitlements({ planId: 'pro_annual', status: 'active', currentPeriodEnd: future }, catalog, now);
  assert.equal(r.active, true);
  assert.ok(r.entitlements.includes('priority_support'));
});

test('entitlements: cancelled keeps access until the period ends', () => {
  const r = resolveEntitlements({ planId: 'pro_annual', status: 'canceled', currentPeriodEnd: future }, catalog, now);
  assert.equal(r.active, true, 'a cancelled customer has paid until period end');
  assert.match(r.reason, /^grace:/);
});

test('entitlements: cancelled after period end loses access', () => {
  const r = resolveEntitlements({ planId: 'pro_annual', status: 'canceled', currentPeriodEnd: past }, catalog, now);
  assert.equal(r.active, false);
});

test('entitlements: past_due within period keeps access (dunning window)', () => {
  const r = resolveEntitlements({ planId: 'pro_monthly', status: 'past_due', currentPeriodEnd: future }, catalog, now);
  assert.equal(r.active, true);
});

test('entitlements: expired and refunded revoke immediately', () => {
  for (const status of ['expired', 'refunded', 'revoked', 'disputed']) {
    const r = resolveEntitlements({ planId: 'pro_monthly', status, currentPeriodEnd: future }, catalog, now);
    assert.equal(r.active, false, status);
    assert.deepEqual(r.entitlements, []);
  }
});

test('entitlements: one-time purchase never expires but refund revokes', () => {
  const ok = resolveEntitlements({ planId: 'lifetime', status: 'active' }, catalog, new Date('2099-01-01'));
  assert.equal(ok.active, true);
  assert.ok(ok.entitlements.includes('lifetime_badge'));

  const refunded = resolveEntitlements({ planId: 'lifetime', status: 'refunded' }, catalog, now);
  assert.equal(refunded.active, false);
});

test('entitlements: unknown plan is inactive, not a crash', () => {
  const r = resolveEntitlements({ planId: 'ghost', status: 'active' }, catalog, now);
  assert.equal(r.active, false);
  assert.equal(r.reason, 'unknown_plan');
});

test('entitlements: free tier is usable and limited', () => {
  const f = freeTier(catalog);
  assert.equal(f.active, true);
  assert.deepEqual(f.entitlements, ['core']);
  assert.equal(f.limits.projects, 3);
});

test('entitlements: union of lifetime + subscription never expires', () => {
  const r = resolveAll(
    [
      { planId: 'pro_monthly', status: 'active', currentPeriodEnd: future },
      { planId: 'lifetime', status: 'active' },
    ],
    catalog,
    now
  );
  assert.equal(r.active, true);
  assert.equal(r.expiresAt, null);
  assert.ok(r.entitlements.includes('priority_support'));
  assert.equal(r.limits.exports_per_month, null, 'unlimited wins over a finite limit');
});

test('denyReason explains refusal', () => {
  assert.equal(denyReason(freeTier(catalog), 'pro'), 'missing:pro');
  assert.equal(denyReason(null, 'pro'), 'no_entitlement_record');
});

// --------------------------------------------------------------- providers

test('razorpay: valid HMAC accepted, wrong secret and tampered body rejected', () => {
  const raw = Buffer.from(JSON.stringify({ event: 'subscription.charged' }));
  const secret = 'rzp_test_secret';
  const sig = crypto.createHmac('sha256', secret).update(raw).digest('hex');

  assert.equal(razorpay.verify(raw, { 'x-razorpay-signature': sig }, secret).ok, true);
  assert.equal(razorpay.verify(raw, { 'x-razorpay-signature': sig }, 'wrong').ok, false);
  assert.equal(razorpay.verify(Buffer.from('{"event":"refund.created"}'), { 'x-razorpay-signature': sig }, secret).ok, false);
  assert.equal(razorpay.verify(raw, {}, secret).reason, 'missing_signature');
  assert.equal(razorpay.verify(raw, { 'x-razorpay-signature': sig }, null).reason, 'no_secret_configured');
});

test('razorpay: subscription event maps to plan and period end', () => {
  const end = Math.floor(Date.now() / 1000) + 86400;
  const body = {
    id: 'evt_1',
    event: 'subscription.activated',
    payload: {
      subscription: {
        entity: { id: 'sub_1', plan_id: 'plan_REPLACE_ANNUAL', notes: { user_id: 'u1' }, current_end: end, customer_id: 'cust_1' },
      },
    },
  };
  const r = razorpay.normalize(body, catalog);
  assert.equal(r.userId, 'u1');
  assert.equal(r.planId, 'pro_annual');
  assert.equal(r.status, 'active');
  assert.equal(new Date(r.currentPeriodEnd).getTime(), end * 1000);
});

test('razorpay: unknown event is ignored rather than guessed', () => {
  const body = { event: 'payment.failed', payload: { payment: { entity: { id: 'pay_1', notes: { user_id: 'u1' } } } } };
  assert.equal(razorpay.normalize(body, catalog), null);
});

test('paddle: valid signature accepted', () => {
  const raw = JSON.stringify({ event_type: 'subscription.updated' });
  const header = paddle.signPayload(raw, 'pdl_secret');
  assert.equal(paddle.verify(raw, { 'paddle-signature': header }, 'pdl_secret').ok, true);
  assert.equal(paddle.verify(raw, { 'paddle-signature': header }, 'other').ok, false);
});

test('paddle: replayed signature outside tolerance is rejected', () => {
  const raw = JSON.stringify({ event_type: 'subscription.updated' });
  const old = Math.floor(Date.now() / 1000) - 3600;
  const header = paddle.signPayload(raw, 'pdl_secret', old);
  const r = paddle.verify(raw, { 'paddle-signature': header }, 'pdl_secret');
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'timestamp_out_of_tolerance');
});

test('paddle: signature with a tampered timestamp is rejected', () => {
  const raw = JSON.stringify({ event_type: 'subscription.updated' });
  const ts = Math.floor(Date.now() / 1000);
  const header = paddle.signPayload(raw, 'pdl_secret', ts);
  // Move the timestamp forward within the tolerance window: h1 was computed over
  // the original ts, so this must fail even though the age check still passes.
  const forged = header.replace(/ts=\d+/, `ts=${ts + 60}`);
  const r = paddle.verify(raw, { 'paddle-signature': forged }, 'pdl_secret');
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'signature_mismatch');
});

test('paddle: subscription normalises to plan and status', () => {
  const body = {
    event_id: 'evt_p1',
    event_type: 'subscription.updated',
    data: {
      id: 'sub_p1',
      status: 'past_due',
      custom_data: { user_id: 'u9' },
      items: [{ price: { id: 'pri_REPLACE_MONTHLY' } }],
      current_billing_period: { ends_at: '2026-07-01T00:00:00Z' },
    },
  };
  const r = paddle.normalize(body, catalog);
  assert.equal(r.userId, 'u9');
  assert.equal(r.planId, 'pro_monthly');
  assert.equal(r.status, 'past_due');
});

test('revenuecat: shared-secret header accepted, with or without Bearer', () => {
  assert.equal(revenuecat.verify({ authorization: 's3cret' }, 's3cret').ok, true);
  assert.equal(revenuecat.verify({ authorization: 'Bearer s3cret' }, 's3cret').ok, true);
  assert.equal(revenuecat.verify({ authorization: 'nope' }, 's3cret').ok, false);
  assert.equal(revenuecat.verify({}, 's3cret').reason, 'signature_mismatch');
  assert.equal(revenuecat.verify({ authorization: 's3cret' }, null).reason, 'no_secret_configured');
});

test('revenuecat: cancellation keeps period end, expiration revokes', () => {
  const exp = Date.now() + 86400000;
  const cancel = revenuecat.normalize(
    { id: 'e1', type: 'CANCELLATION', app_user_id: 'u1', product_id: 'pro_annual:annual', expiration_at_ms: exp },
    catalog
  );
  assert.equal(cancel.status, 'canceled');
  assert.equal(cancel.planId, 'pro_annual');

  const expire = revenuecat.normalize(
    { id: 'e2', type: 'EXPIRATION', app_user_id: 'u1', product_id: 'pro_annual:annual', expiration_at_ms: exp },
    catalog
  );
  assert.equal(expire.status, 'expired');
});

test('revenuecat: TEST events and events without a user are ignored', () => {
  assert.equal(revenuecat.normalize({ id: 'e', type: 'TEST' }, catalog), null);
  assert.equal(revenuecat.normalize({ id: 'e', type: 'RENEWAL' }, catalog), null);
});

test('gumroad: url secret must match', () => {
  assert.equal(gumroad.verify({ urlSecret: 'abc', expectedSecret: 'abc', rawBody: '', headers: {} }).ok, true);
  assert.equal(gumroad.verify({ urlSecret: 'abd', expectedSecret: 'abc', rawBody: '', headers: {} }).ok, false);
  assert.equal(gumroad.verify({ urlSecret: '', expectedSecret: 'abc', rawBody: '', headers: {} }).reason, 'missing_url_secret');
});

test('gumroad: refund ping revokes the purchase', () => {
  const sale = gumroad.normalize({ sale_id: 's1', email: 'a@b.c', product_id: 'gumroad_lifetime', refunded: 'false' }, catalog);
  assert.equal(sale.status, 'active');
  assert.equal(sale.planId, 'lifetime');

  const refund = gumroad.normalize({ sale_id: 's1', email: 'a@b.c', product_id: 'gumroad_lifetime', refunded: 'true' }, catalog);
  assert.equal(refund.status, 'refunded');
});

// ------------------------------------------------------------------- store

test('store: atomic persistence and idempotency', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monet-'));
  const file = path.join(dir, 'store.json');
  const s = new Store(file);
  assert.equal(s.markEvent('evt_1'), true);
  assert.equal(s.markEvent('evt_1'), false, 'same event must not apply twice');
  s.upsertSubscription('u1', { planId: 'pro_monthly', status: 'active' });

  const reloaded = new Store(file);
  assert.equal(reloaded.getSubscription('u1').planId, 'pro_monthly');
  assert.equal(reloaded.hasEvent('evt_1'), true);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('store: revoked licence is recognised', () => {
  const s = new Store(null);
  s.addLicense({ licenseId: 'lic_1', subject: 'u1' });
  assert.equal(s.isRevoked('lic_1'), false);
  s.revokeLicense('lic_1', 'refund');
  assert.equal(s.isRevoked('lic_1'), true);
});

// -------------------------------------------------------------------- gate

test('gate: offline allows a valid licence and refuses a forged one', () => {
  const gate = createGate({ catalog, publicKeyPem });
  const token = issueLicense({ subject: 'u1', planId: 'pro_annual', entitlements: ['core', 'pro'] }, privateKeyPem);

  const good = gate.checkOffline({ authorization: `License ${token}` }, 'pro');
  assert.equal(good.allowed, true);

  const none = gate.checkOffline({}, 'pro');
  assert.equal(none.allowed, false);
  assert.equal(none.reason, 'no_license');

  const tampered = gate.checkOffline({ authorization: `${token}x` }, 'pro');
  assert.equal(tampered.allowed, false);
  assert.match(tampered.reason, /^invalid_license:/);
});

test('gate: online reads the stored subscription', () => {
  const s = new Store(null);
  s.upsertSubscription('u2', { planId: 'pro_monthly', status: 'active', currentPeriodEnd: '2099-01-01T00:00:00Z' });
  const gate = createGate({ catalog, publicKeyPem, store: s });

  assert.equal(gate.checkOnline('u2', 'pro').allowed, true);
  assert.equal(gate.checkOnline('u2', 'lifetime_badge').allowed, false);
  assert.equal(gate.checkOnline('nobody', 'pro').allowed, false);
});

test('gate: middleware answers 402, not 403', () => {
  const s = new Store(null);
  const gate = createGate({ catalog, publicKeyPem, store: s });
  const mw = gate.middleware('pro');
  let status = null;
  let body = '';
  const res = {
    setHeader() {},
    set statusCode(v) { status = v; },
    get statusCode() { return status; },
    end(b) { body = b; },
  };
  mw({ headers: {} }, res, () => { throw new Error('should not call next'); });
  assert.equal(status, 402);
  assert.equal(JSON.parse(body).error, 'payment_required');
});

// -------------------------------------------------------------- end-to-end

await testAsync('server: signed razorpay webhook grants access, replay does not', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monet-e2e-'));
  const keys = generateKeyPair();
  fs.writeFileSync(path.join(dir, 'priv.pem'), keys.privateKeyPem);
  fs.writeFileSync(path.join(dir, 'pub.pem'), keys.publicKeyPem);

  const server = createServer({
    env: {
      STORE_PATH: path.join(dir, 'store.json'),
      LICENSE_PRIVATE_KEY_PATH: path.join(dir, 'priv.pem'),
      LICENSE_PUBLIC_KEY_PATH: path.join(dir, 'pub.pem'),
      SERVER_API_KEY: 'test_api_key',
      WEBHOOK_SECRET_RAZORPAY: 'rzp_secret',
    },
  });
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;

  const end = Math.floor(Date.now() / 1000) + 86400;
  const event = {
    id: 'evt_e2e_1',
    event: 'subscription.activated',
    payload: {
      subscription: {
        entity: { id: 'sub_e2e', plan_id: 'plan_REPLACE_ANNUAL', notes: { user_id: 'u_e2e' }, current_end: end },
      },
    },
  };
  const raw = JSON.stringify(event);
  const sig = crypto.createHmac('sha256', 'rzp_secret').update(raw).digest('hex');

  const post = (body, signature) =>
    fetch(`${base}/webhooks/razorpay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': signature },
      body,
    });

  const first = await post(raw, sig);
  assert.equal(first.status, 200);

  const me = await (await fetch(`${base}/v1/me`, { headers: { 'x-user-id': 'u_e2e' } })).json();
  assert.equal(me.active, true);
  assert.ok(me.entitlements.includes('priority_support'));

  // Replay the identical event: must be acknowledged but not re-applied.
  const replay = await post(raw, sig);
  assert.equal(replay.status, 200);
  assert.equal(server.store.hasEvent('evt_e2e_1'), true);

  // Wrong signature is refused.
  const bad = await post(raw, 'deadbeef');
  assert.equal(bad.status, 401);

  // Unauthenticated admin call is refused; authenticated one works.
  const noAuth = await fetch(`${base}/v1/license/issue`, { method: 'POST', body: '{}' });
  assert.equal(noAuth.status, 401);

  const issued = await (
    await fetch(`${base}/v1/license/issue`, {
      method: 'POST',
      headers: { 'x-api-key': 'test_api_key', 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'u_e2e', planId: 'lifetime' }),
    })
  ).json();
  assert.ok(issued.license);
  assert.equal(verifyLicense(issued.license, keys.publicKeyPem).valid, true);

  // Tampered licence is rejected by the public verify endpoint.
  const tampered = await (
    await fetch(`${base}/v1/license/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: `${issued.license}x` }),
    })
  ).json();
  assert.equal(tampered.valid, false);

  // Revocation is honoured.
  await fetch(`${base}/v1/license/revoke`, {
    method: 'POST',
    headers: { 'x-api-key': 'test_api_key', 'Content-Type': 'application/json' },
    body: JSON.stringify({ licenseId: issued.claims.lid, reason: 'test' }),
  });
  const afterRevoke = await (
    await fetch(`${base}/v1/license/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: issued.license }),
    })
  ).json();
  assert.equal(afterRevoke.valid, false);
  assert.equal(afterRevoke.reason, 'license_revoked');

  // Checkout without configuration refuses to invent a URL.
  const checkout = await fetch(`${base}/v1/checkout?plan=pro_monthly&provider=razorpay`);
  assert.equal(checkout.status, 501);

  // Public catalog works with no auth.
  const cat = await (await fetch(`${base}/v1/catalog`)).json();
  assert.ok(cat.plans.length >= 4);
  assert.equal(cat.plans[0].price.INR !== undefined, true);

  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

await testAsync('server: paddle replay window enforced end to end', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monet-pdl-'));
  const server = createServer({
    env: {
      STORE_PATH: path.join(dir, 'store.json'),
      WEBHOOK_SECRET_PADDLE: 'pdl_secret',
    },
  });
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;

  const raw = JSON.stringify({
    event_id: 'evt_pdl_1',
    event_type: 'subscription.updated',
    data: {
      id: 'sub_pdl',
      status: 'active',
      custom_data: { user_id: 'u_pdl' },
      items: [{ price: { id: 'pri_REPLACE_MONTHLY' } }],
      current_billing_period: { ends_at: '2099-01-01T00:00:00Z' },
    },
  });

  const fresh = await fetch(`${base}/webhooks/paddle`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Paddle-Signature': paddle.signPayload(raw, 'pdl_secret') },
    body: raw,
  });
  assert.equal(fresh.status, 200);

  const stale = await fetch(`${base}/webhooks/paddle`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Paddle-Signature': paddle.signPayload(raw, 'pdl_secret', Math.floor(Date.now() / 1000) - 7200),
    },
    body: raw,
  });
  assert.equal(stale.status, 401);

  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

// ---------------------------------------------------------------- reporting

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) {
    console.error(`\nFAIL ${f.name}\n  ${f.error.message}`);
  }
  process.exit(1);
}
