# Integration guide by product type

Pick the row that matches what you are shipping. Each section says what to use, why,
and what to skip.

## 1. Mobile app (iOS / Android)

**Use RevenueCat.** Apple and Google own the billing; RevenueCat normalises their
events and gives you one entitlement model across both stores. The India restriction
on RevenueCat's *web* billing engine does not apply to in-app purchases.

Setup:

1. Create products in App Store Connect / Play Console with matching identifiers, e.g. `pro_monthly` and `pro_annual`.
2. In RevenueCat, create an entitlement called `pro` and attach both products to it.
3. Set `plan.providerIds.revenuecat` in `catalog.js` to the product identifiers.
4. Point a RevenueCat webhook at `POST /webhooks/revenuecat` with an `Authorization` secret equal to `WEBHOOK_SECRET_REVENUECAT`.
5. In the app, use the RevenueCat SDK for purchase and restore. Use `/v1/me` (or the SDK's own customer info) to decide what to unlock.

**Do not** build your own receipt validation. RevenueCat does it, and getting it wrong
means either free access or paying customers locked out.

Restore purchases: call the SDK's restore method and surface it on the paywall. Apple
requires a restore path for any non-consumable or subscription.

## 2. SaaS / web app

**India customers → Razorpay. International → Paddle (merchant of record).**
See `research/01-billing-india.md` for the evidence.

Razorpay:

1. Create a Plan in the dashboard for each subscription tier; put its id in `plan.providerIds.razorpay_plan`.
2. Create subscriptions server-side with `notes: { user_id }` — the adapter uses that to attribute the webhook.
3. Subscribe to `subscription.activated`, `charged`, `cancelled`, `halted`, `completed`, and `payment.captured`.
4. Set `WEBHOOK_SECRET_RAZORPAY` to the webhook secret.

Recurring payments in India need an RBI-compliant mandate. Razorpay Subscriptions and
UPI Autopay handle it. A stored card charged on a timer does not, and will fail.

Paddle:

1. Create prices; put ids in `plan.providerIds.paddle_price`.
2. Pass `custom_data: { user_id }` at checkout.
3. Point notifications at `POST /webhooks/paddle`; set `WEBHOOK_SECRET_PADDLE`.

Then gate routes:

```js
import { createGate } from './monetization/src/gate.js';
const gate = createGate({ catalog, store });

app.get('/api/export', gate.middleware('pro'), handler);
```

402 is the right status for "needs a paid plan" — it tells the client to show an
upgrade prompt rather than an error.

## 3. Desktop app (Windows / macOS / Linux)

**Sell through Paddle or Razorpay, deliver a signed licence file.** No account needed,
works offline, survives your server being down.

Flow:

1. Customer pays; webhook arrives; `syncLicense()` issues a token.
2. Show the token on a thank-you page and email it.
3. The app verifies it locally with the embedded public key.

```js
import { verifyLicense } from './monetization/src/license.js';
const PUBLIC_KEY = `-----BEGIN PUBLIC KEY----- ... `;

function unlock(token) {
  const r = verifyLicense(token, PUBLIC_KEY);
  if (!r.valid) return { ok: false, reason: r.reason };
  return { ok: true, plan: r.payload.plan, entitlements: r.payload.ent };
}
```

Ship the **public** key only. Subscription licences carry `exp`; lifetime licences
carry `exp: null`.

Windows specifics: sign the installer if you can (an unsigned MSIX gets SmartScreen
warnings and Microsoft Store rejects it), and ship a privacy policy URL — its absence
is the most common Store rejection.

## 4. Browser extension

**Free tier in the store, paid tier unlocked by licence key.** Chrome Web Store does not
process payments, so the purchase happens on your site.

1. Sell via Razorpay or Paddle; issue a licence.
2. User pastes the key into the extension's options page.
3. Verify locally with the public key, store the token in `chrome.storage.local`.
4. Re-verify on startup so expiry and revocation take effect.

Do not bundle the private key, and do not call a private API from the extension to
"check" a purchase without also verifying the licence — otherwise anyone who can read
network traffic can fake the response.

## 5. Digital product (template, dataset, e-book)

**Gumroad, or your own site with Paddle.** Both are merchants of record, so tax is
handled. Gumroad is 10% + $0.50 and takes an afternoon; Paddle is cheaper at volume
but needs verification.

If the product is a file, use Gumroad's own delivery and licence keys. If it is a web
tool, use the SaaS path.

## What to skip

- **Do not** build custom card handling. Ever.
- **Do not** store card data, even "temporarily".
- **Do not** put API keys or webhook secrets in a client app. Only the licence public key belongs there.
- **Do not** enable auto-renewing plans before you have tested cancellation, refund, and failed-payment paths end to end.
