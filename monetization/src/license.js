/**
 * Signed licence tokens for products that run offline.
 *
 * Format:  hs1.<base64url(payload)>.<base64url(signature)>
 * Signature: Ed25519 over the ASCII string "hs1.<base64url(payload)>"
 *
 * Why this shape:
 *   - Ed25519 gives 64-byte signatures and a public key small enough to embed in
 *     a desktop binary or browser extension. The private key never leaves the server.
 *   - Signing the version prefix plus payload means a token cannot be re-prefixed
 *     or downgraded to another format.
 *   - The payload is readable (base64, not encrypted). That is fine: a licence is
 *     not a secret, it is a claim, and the signature is what makes it true.
 *
 * A product verifies a token locally with only the public key. That is what lets a
 * desktop app work with no network and still refuse a forged licence.
 */

import crypto from 'node:crypto';

const PREFIX = 'hs1';
export const DEFAULT_SKEW_SECONDS = 300;

const b64u = (buf) => Buffer.from(buf).toString('base64url');

export function generateKeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  return {
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }),
    privateKeyPem: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  };
}

function sign(input, privateKeyPem) {
  const key = crypto.createPrivateKey(privateKeyPem);
  return crypto.sign(null, Buffer.from(input, 'utf8'), key);
}

/**
 * @param {object} opts
 *   subject   stable customer id (never an email — emails change)
 *   planId    plan the licence was issued for
 *   entitlements array of capability strings
 *   expiresAt ISO string, or null for a perpetual licence
 *   licenseId unique id, so a licence can be revoked by id later
 *   issuer    your product or company name
 */
export function issueLicense(opts, privateKeyPem) {
  const now = opts.issuedAt ? new Date(opts.issuedAt) : new Date();
  const payload = {
    v: 1,
    lid: opts.licenseId || crypto.randomUUID(),
    sub: String(opts.subject || ''),
    plan: opts.planId || null,
    ent: Array.isArray(opts.entitlements) ? [...opts.entitlements] : [],
    iat: Math.floor(now.getTime() / 1000),
    exp: opts.expiresAt ? Math.floor(new Date(opts.expiresAt).getTime() / 1000) : null,
    iss: opts.issuer || 'monetization',
  };
  if (!payload.sub) throw new Error('license subject is required');

  const body = `${PREFIX}.${b64u(JSON.stringify(payload))}`;
  const signature = sign(body, privateKeyPem);
  return `${body}.${b64u(signature)}`;
}

/**
 * Verify locally. Returns { valid, payload, reason }.
 * Never throws on malformed input — a licence file is untrusted input.
 */
export function verifyLicense(token, publicKeyPem, { now = new Date(), skewSeconds = DEFAULT_SKEW_SECONDS } = {}) {
  if (typeof token !== 'string') return { valid: false, reason: 'not_a_string' };
  const parts = token.trim().split('.');
  if (parts.length !== 3) return { valid: false, reason: 'malformed' };
  const [prefix, payloadB64, sigB64] = parts;
  if (prefix !== PREFIX) return { valid: false, reason: 'unsupported_version' };

  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return { valid: false, reason: 'bad_payload' };
  }

  const body = `${prefix}.${payloadB64}`;
  let ok = false;
  try {
    const key = crypto.createPublicKey(publicKeyPem);
    ok = crypto.verify(null, Buffer.from(body, 'utf8'), key, Buffer.from(sigB64, 'base64url'));
  } catch {
    return { valid: false, reason: 'bad_public_key' };
  }
  if (!ok) return { valid: false, reason: 'bad_signature' };

  const nowSec = Math.floor(now.getTime() / 1000);
  if (payload.iat && payload.iat > nowSec + skewSeconds) {
    return { valid: false, reason: 'issued_in_future', payload };
  }
  if (payload.exp !== null && payload.exp !== undefined && payload.exp <= nowSec) {
    return { valid: false, reason: 'expired', payload };
  }

  return { valid: true, payload, reason: null };
}

/** Read a licence's claims without verifying. For display only, never for gating. */
export function decodeLicense(token) {
  try {
    const payloadB64 = String(token).trim().split('.')[1];
    return JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

/**
 * Hash a licence id for storage. Revocation lists and support lookups should not
 * require keeping the full token, which is a bearer credential.
 */
export function licenseFingerprint(token) {
  return crypto.createHash('sha256').update(String(token).trim()).digest('hex').slice(0, 32);
}
