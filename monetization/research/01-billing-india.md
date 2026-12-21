# Billing research — India-based seller, global customers

Researched 2026-12-21. Every claim is marked **verified** (fetched from the provider's own
page on that date) or **unverified** (needs a check before you rely on it). Fees change;
re-check before signing anything.

## The constraint that shapes everything

> "RevenueCat Billing currently has the following limitations: … **Customers based in India
> aren't supported**, due to additional data collection and subscription billing requirements
> in that region."

— [RevenueCat Web Billing overview](https://www.revenuecat.com/docs/web/web-billing/overview), fetched 2026-12-21. **Verified.**

This is specifically the *RevenueCat Billing* engine (their own billing, Stripe as gateway).
It does **not** mean RevenueCat is useless: the same page documents three billing engines:

| Engine | Who owns products, renewals, tax, emails | Use when |
|---|---|---|
| RevenueCat Billing | RevenueCat (Stripe gateway) | Fastest path, but **not for India-based customers** |
| Stripe Billing | You, in Stripe | You already run Stripe Billing |
| Paddle Billing | Paddle, as merchant of record | You want MoR tax handling |

**Verified.** So: for **mobile in-app purchases** RevenueCat is the right tool and the India
restriction does not apply (Apple/Google handle billing). For **web checkout sold to
Indian customers**, do not build on RevenueCat Billing. Use a domestic gateway.

## Web and SaaS billing options

| Provider | India seller | Indian customers | Fee | Upfront | Notes |
|---|---|---|---|---|---|
| **Razorpay** | Yes, standard | Yes, native | No setup fee; pay per transaction (~2% cards, +1.2% on international cards) | ₹0 | Best domestic fit: UPI, cards, netbanking, subscriptions, INR settlement. Fee figures **verified** on razorpay.com/pricing; exact rate depends on method and volume — confirm at signup |
| **Paddle** | **Yes** — their unsupported-country list does not include India | Yes, as MoR | 5% + $0.50 (verify current rate) | $0 | Merchant of record: handles VAT/GST/sales tax, invoices, fraud. Seller eligibility **verified** on paddle.com help; fee **unverified** |
| **Gumroad** | Yes | Yes, as MoR | **10% + $0.50** direct; **30%** via Discover | $0 | Simplest launch for a digital product. MoR since 2025-01-01, handles tax. **Verified** on gumroad.com/pricing |
| **Stripe (direct)** | Restricted | Yes | 2.9% + 30¢ typical | $0 | Stripe lists India as **"Preview"**, not general availability, on stripe.com/global. **Verified** — treat as unavailable until confirmed |
| **Lemon Squeezy** | Unverified | Unverified | ~5% + 50¢ | $0 | Docs URL 404'd during research; Stripe acquired it. **Check before planning** |
| **Dodo Payments** | Unverified | Unverified | Varies | $0 | Merchant of record for SaaS/digital; publishes a "Countries Eligible for Merchant Acceptance" page. **Read that page before use** |
| **Cashfree / PayU / Instamojo** | Yes | Yes | Per-transaction | ₹0 | Viable domestic alternatives to Razorpay; verify onboarding |

## Mobile and app stores

| Platform | Seller fee | Notes |
|---|---|---|
| Apple App Store | $99/year | Required for iOS IAP; RevenueCat sits on top |
| Google Play | $25 one-time | Required for Android IAP |
| Microsoft Store | **No registration fee** under the current onboarding flow (verified on learn.microsoft.com, 2026-12-21) | Good route for a Windows desktop app |
| RevenueCat | **Free up to $2,500 monthly tracked revenue, then 1% of MTR** (verified on revenuecat.com/pricing) | Only charges on revenue it tracks |

## India-specific compliance to confirm with a professional

Flagged, not advised on.

- **GST**: export of services is generally zero-rated with the right documentation (LUT); domestic SaaS attracts GST. Thresholds and treatment depend on turnover — confirm with a CA.
- **Recurring payments (RBI e-mandate)**: card-based recurring charges need additional factor authentication and have a per-charge cap without re-authentication. This is the most common reason an Indian subscription flow "works in test, fails in production". UPI Autopay and Razorpay Subscriptions handle it; a naive card-on-file loop does not.
- **FEMA / inward remittance**: USD from Paddle or Gumroad is an export of services. Expect bank documentation and FIRC/FIRA per remittance.
- **TDS**: platform deductions and your own filing differ per route.
- **PAN** required everywhere. **IEC** is not required for services.

## Recommendation

| Product type | Primary | Fallback |
|---|---|---|
| Mobile app with subscriptions | RevenueCat + Apple/Google IAP | — |
| SaaS sold to Indian customers | Razorpay (UPI + cards + subscriptions) | Cashfree |
| SaaS sold internationally | Paddle as MoR | Gumroad for a simple product |
| Desktop app licence | Paddle or Razorpay checkout → our own signed licence | Gumroad licence keys |
| Browser extension | Store listing + Razorpay/Paddle for the paid tier | Gumroad |

The module in `../src` keeps the provider behind an adapter, so you can start on Gumroad and
move to Paddle without touching entitlement logic.

## What I did not do

- No accounts created, no terms accepted, no payment details entered.
- No listing published.
- No fee assumed current beyond the fetch date above.
