# Monetization module

A self-contained, dependency-free module for selling software: plans, entitlements,
signed licences, and webhook adapters for RevenueCat, Razorpay, Paddle and Gumroad.

It is deliberately independent of any one product. The Hone & Season site does not
import it, and nothing here imports the site. Drop it into the next project by copying
the `src/` folder, or publish it as a private package.

## Why it looks like this

Most monetization code rots because it couples three things that change at different
speeds: the **provider** (RevenueCat today, Paddle tomorrow), the **plan** (prices and
bundles change monthly), and the **capability** (what the code actually gates). This
module keeps them apart.

```
provider webhook  ──►  normalised record  ──►  entitlement resolution  ──►  feature gate
   (signature)          (one shape)              (status → capabilities)      (allow / 402)
```

Code asks `hasEntitlement('pro')`. It never asks "is this user on pro_annual?".
That single rule is what lets you change pricing without touching product code, and
swap providers without changing either.

## Quick start

```bash
cd monetization
node src/cli.js keygen                  # Ed25519 keypair for licences
node test/run.js                        # 36 tests, real crypto, real HTTP
node src/cli.js serve                   # reference server on :8787
```

Issue a licence and verify it:

```bash
node src/cli.js issue --user user_42 --plan pro_annual --expires 2027-01-01T00:00:00Z
node src/cli.js verify <token>
```

## What is in here

| Path | What it does |
|---|---|
| `src/catalog.js` | Plans, prices, entitlements, provider IDs. **Edit this per product** |
| `src/entitlements.js` | Turns a subscription status into live capabilities |
| `src/license.js` | Ed25519 signed licences for offline products |
| `src/store.js` | Atomic JSON persistence + webhook idempotency |
| `src/gate.js` | Offline and online feature gates, Express-style middleware |
| `src/providers/*.js` | Signature verification and event normalisation per provider |
| `src/server.js` | Reference HTTP server: webhooks, entitlements, licence issue/revoke |
| `src/cli.js` | keygen / issue / verify / simulate / serve |
| `test/run.js` | The test suite |
| `research/` | Marketplace and billing research with sources |
| `docs/` | Integration guides, pricing, launch checklist |
| `listings/` | Listing copy templates |
| `site/` | A product page you can drop into any site |

## The five rules this module enforces

**1. Gate on capabilities, never on plan IDs.** `pro_annual` is a product decision.
`pro` is a promise to the customer.

**2. A cancelled subscription keeps access until the period ends.** They paid for the
term. Revoking immediately is wrong and generates support tickets. `canceled` and
`past_due` are grace states; only `expired`, `refunded`, `revoked` and chargebacks
revoke immediately.

**3. Webhooks are signed bytes, not parsed objects.** Every verifier takes the raw
body. Parsing and re-serialising JSON changes key order and breaks every HMAC.

**4. Duplicate webhooks must not double-apply.** Providers retry. `store.markEvent()`
makes every handler idempotent by event id, so a retried renewal cannot extend a
subscription twice.

**5. Never invent a payment URL.** If a checkout link is not configured, the server
returns 501 and names the environment variable to set. A fabricated URL is worse than
an error, because a customer might pay into it.

## Security posture

- Licence tokens are **Ed25519-signed**. The private key stays server-side; products embed only the public key. A customer editing their licence file gets `bad_signature`, not a free upgrade.
- All signature and secret comparisons are **constant-time** (`crypto.timingSafeEqual`).
- Paddle signatures include a timestamp, so the verifier enforces a 5-minute window — a captured request cannot be replayed later.
- Payloads are capped at 256 KB and the raw body is read with a hard limit.
- Admin endpoints require `SERVER_API_KEY`; unset means the endpoint refuses rather than allows.
- Licence storage keeps a **fingerprint**, not the token. A licence is a bearer credential.
- Revocation is honoured by both the verify endpoint and the offline gate (when a store is attached).

## Known limits — stated so you can plan around them

- **JSON file storage.** Fine to a few thousand customers. Move to Postgres/Supabase before you need concurrent writers on multiple instances.
- **No tax handling.** The providers that are merchants of record (Paddle, Gumroad) handle tax. Razorpay does not — you are the seller and GST is your obligation.
- **No refund automation.** Refunds arrive as webhook events and revoke access; issuing the refund is done in the provider dashboard.
- **RevenueCat web billing cannot sell to India-based customers** — see `research/01-billing-india.md`. Mobile IAP is unaffected.
- **No client-side obfuscation.** An offline licence can be extracted from a binary by someone determined enough. The signature stops forgery, not copying; server checks are what stop sharing, and that is a product decision.

## Adding this to a new product

1. Copy `monetization/` into the new repo.
2. Edit `src/catalog.js`: plans, prices, entitlements, provider IDs.
3. `node src/cli.js keygen` and keep the private key in your host's secret store.
4. Choose the billing route from `research/01-billing-india.md`.
5. Wire the relevant webhook route into your server (or deploy `src/server.js` as a service).
6. Gate features with `createGate(...)`.
7. Run `node test/run.js` and add tests for your own plans.

Per-product-type instructions are in `docs/01-integration.md`.
