# Marketplace research — where software can legally be sold from India

Researched 2026-12-21. **Verified** = read on the platform's own page that day. **Unverified**
= widely reported but not confirmed here; check before relying on it.

## Desktop software (Windows/macOS/Linux)

| Platform | Fee | Upfront | India seller | Verdict |
|---|---|---|---|---|
| **Own site + Paddle/Gumroad** | Paddle ~5%+50¢ / Gumroad 10%+50¢ | $0 | Yes | **Primary.** Best margin, you own the customer list |
| **Microsoft Store** | Store fee (typically 15% for apps) | **$0** (verified) | Yes | Good second channel for a Windows app; needs a signed MSIX |
| **Gumroad** | 10% + $0.50 | $0 | Yes | Fastest to first sale; hosts the file for you |
| **itch.io** | Creator sets the share, default 10% | $0 | Yes (PayPal/Stripe payouts) | Only for games or tools with an indie audience |
| **GitHub Releases** | 0% | $0 | Yes | Distribution, not a store — pair with your own licence keys |
| **Envato Market** | Substantial author fee, exclusive and non-exclusive rates differ | $0 | **Unverified** | Only for a polished, mass-market product; review is strict |

## SaaS and web apps

| Platform | Fee | Notes |
|---|---|---|
| **Own site** | Payment provider fee only | The only channel where you keep the customer relationship |
| **Product Hunt** | Free | Launch amplification, not a sales channel. One launch per product |
| **SaaS directories** (AlternativeTo, SaaSHub, indie lists) | Free tiers exist | Backlinks and discovery; submit only where the product genuinely fits |
| **AppSumo** | Revenue share, deal-dependent | Lifetime-deal marketplace; terms **unverified**, and it trains customers to expect lifetime pricing. Avoid early |

## Mobile apps

| Platform | Fee | Notes |
|---|---|---|
| **Apple App Store** | $99/year | Mandatory for iOS distribution |
| **Google Play** | $25 one-time | Mandatory for Play distribution |
| **F-Droid** | Free | Open-source Android only; strict build-from-source rules |
| **Direct APK** | 0% | **Do not** distribute a signed APK publicly without checking current Google Play developer verification and Android sideloading policy. It changes, and a wrong call gets the app blocked |

## Services and freelance (to fund the products)

| Platform | Commission | Notes |
|---|---|---|
| **Fiverr** | 20% of each order | Fast first revenue, low ticket |
| **Upwork** | Sliding, roughly 10% | Higher ticket, more competition |
| **GitHub Sponsors** | 0% platform fee | Only works with an audience |

## Eligibility and practical constraints for an India-based seller

- **PAN** required by every payment route. **GST** may be required depending on turnover.
- **Payouts**: Paddle and Gumroad pay USD to an Indian bank account; expect FIRC/FIRA paperwork per remittance. Razorpay settles in INR.
- **Verification**: Paddle and Gumroad require identity or business verification before payouts go live. Budget 1–5 days.
- **Store review**: Microsoft Store and Envato review submissions. A broken installer or a missing privacy policy is the usual rejection reason.
- **Tax**: marketplaces acting as merchant of record (Gumroad, Paddle) handle sales tax and VAT. Direct sales do not.

## What to prepare once per product

1. Product page on your own site — the hub every listing links back to.
2. 5–7 screenshots at a consistent size, showing the actual product.
3. A 30–60 second demo (GIF or MP4) of the core action working.
4. Short description (under 160 characters) and long description (300–600 words).
5. Pricing with a free tier that is genuinely useful.
6. FAQ covering refunds, updates, platform support, and licence terms.
7. Privacy policy and licence or EULA.
8. A support address a human answers.

Templates for all of these are in `../listings/`.

## Honest notes

- **Do not** list the same product on ten platforms with identical copy. Duplicate listings get flagged and read as spam.
- **Do not** buy reviews, incentivise ratings, or seed fake customers. Every platform forbids it, and it is the fastest way to lose an account permanently.
- **Do not** claim a Product Hunt feature you did not have.
- A listing is not marketing. Traffic has to come from search, communities, or paid — and paid is not in scope.
