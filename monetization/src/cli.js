#!/usr/bin/env node
/**
 * CLI. Everything here is a real operation on the real store and keys.
 *
 *   keygen                      generate an Ed25519 licence keypair
 *   issue --user U --plan P     issue a licence token
 *   verify <token>              verify a licence token locally
 *   simulate --provider P --event E --user U
 *                               send a correctly signed webhook to a running server
 *   serve                       start the reference server
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { generateKeyPair, issueLicense, verifyLicense, decodeLicense } from './license.js';
import { catalog, planById, planByProviderId } from './catalog.js';
import * as paddle from './providers/paddle.js';

const args = process.argv.slice(2);
const cmd = args[0];

function flag(name, fallback = null) {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
}

function keyPaths() {
  return {
    priv: process.env.LICENSE_PRIVATE_KEY_PATH || '.keys/license-private.pem',
    pub: process.env.LICENSE_PUBLIC_KEY_PATH || '.keys/license-public.pem',
  };
}

function keygen() {
  const { priv, pub } = keyPaths();
  fs.mkdirSync(path.dirname(priv), { recursive: true });
  const { publicKeyPem, privateKeyPem } = generateKeyPair();
  fs.writeFileSync(priv, privateKeyPem, { mode: 0o600 });
  fs.writeFileSync(pub, publicKeyPem, { mode: 0o644 });
  console.log(`private key -> ${priv} (mode 600, never commit this)`);
  console.log(`public key  -> ${pub} (embed this in your product)`);
  console.log('\npublic key:\n' + publicKeyPem);
}

function issue() {
  const { priv, pub } = keyPaths();
  if (!fs.existsSync(priv)) throw new Error(`no private key at ${priv}; run: keygen`);
  const user = flag('user');
  const planId = flag('plan', 'pro_annual');
  const plan = planById(catalog, planId);
  if (!plan) throw new Error(`unknown plan: ${planId}`);
  if (!user) throw new Error('--user is required');

  const expiresAt = plan.type === 'one_time' ? null : flag('expires', null);
  const token = issueLicense(
    { subject: user, planId: plan.id, entitlements: plan.entitlements, expiresAt, issuer: catalog.productId },
    fs.readFileSync(priv, 'utf8')
  );
  const check = verifyLicense(token, fs.readFileSync(pub, 'utf8'));
  if (!check.valid) throw new Error(`self-check failed: ${check.reason}`);

  console.log(token);
  console.error(`\nverified: plan=${check.payload.plan} entitlements=${check.payload.ent.join(',')} exp=${check.payload.exp ? new Date(check.payload.exp * 1000).toISOString() : 'never'}`);
}

function verify() {
  const token = args[1];
  if (!token) throw new Error('usage: verify <token>');
  const { pub } = keyPaths();
  if (!fs.existsSync(pub)) throw new Error(`no public key at ${pub}`);
  const result = verifyLicense(token, fs.readFileSync(pub, 'utf8'));
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = result.valid ? 0 : 1;
}

async function simulate() {
  const provider = flag('provider', 'paddle');
  const event = flag('event', 'subscription.updated');
  const user = flag('user', 'user_test_1');
  const planId = flag('plan', 'pro_annual');
  const base = flag('url', 'http://localhost:8787');
  const plan = planById(catalog, planId);
  if (!plan) throw new Error(`unknown plan: ${planId}`);

  const priceId = (plan.providerIds && plan.providerIds.paddle_price) || 'pri_test';
  const periodEnd = new Date(Date.now() + 30 * 864e5).toISOString();
  const secret = process.env.WEBHOOK_SECRET_PADDLE || 'test_paddle_secret';

  const body = {
    event_id: `evt_${crypto.randomUUID()}`,
    event_type: event,
    data: {
      id: `sub_${crypto.randomUUID()}`,
      status: 'active',
      customer_id: `ctm_${user}`,
      custom_data: { user_id: user },
      items: [{ price: { id: priceId } }],
      current_billing_period: { ends_at: periodEnd },
    },
  };

  const raw = JSON.stringify(body);
  const res = await fetch(`${base}/webhooks/${provider}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Paddle-Signature': paddle.signPayload(raw, secret) },
    body: raw,
  });
  console.log(`${res.status} ${await res.text()}`);
}

async function serve() {
  const { createServer } = await import('./server.js');
  const port = Number(process.env.PORT || 8787);
  createServer().listen(port, () => console.log(`listening on http://localhost:${port}`));
}

const commands = { keygen, issue, verify, simulate, serve };

if (!cmd || !commands[cmd]) {
  console.log('usage: node src/cli.js <keygen|issue|verify|simulate|serve>');
  process.exit(cmd ? 1 : 0);
}

try {
  await commands[cmd]();
} catch (err) {
  console.error(`error: ${err.message}`);
  process.exit(1);
}
