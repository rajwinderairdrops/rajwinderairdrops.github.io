# Pricing framework

Not a set of magic numbers — a way to choose numbers you can defend.

## Structure

Three tiers, and the free tier must be genuinely useful:

| Tier | Purpose | Typical shape |
|---|---|---|
| **Free** | Proves the product works, earns trust, and is what search traffic lands on | Real capability, a limit that a casual user never hits |
| **Pro** | The default purchase | Monthly and annual; annual at ~2 months free |
| **Lifetime** | Captures people who hate subscriptions; funds early development | ~2–3× annual |

Rules that matter more than the numbers:

- **The free tier should not be crippled.** A trial that expires teaches nobody. A free tier with a real limit produces word of mouth.
- **Never discount below the annual price per month** on the monthly plan — it makes annual look like a trap.
- **Price in the currency the customer thinks in.** INR for Indian customers, USD elsewhere. The catalog supports both per plan.
- **Do not launch a lifetime tier in month one.** You do not yet know your costs. Add it after you know your support burden.

## Anchor points that work for small software

| Product type | Free | Pro monthly | Pro annual | Lifetime |
|---|---|---|---|---|
| Utility / single-purpose tool | Core action | ₹149–299 / $2–5 | ₹1,499–2,999 / $20–39 | ₹3,999–4,999 / $59–79 |
| SaaS with ongoing costs | Limited usage | ₹499–999 / $9–19 | ₹4,999–9,999 / $79–149 | usually none |
| Desktop app | Watermarked / limited exports | ₹299–499 / $5–9 | ₹2,499–3,999 / $29–49 | ₹4,999–7,999 / $79–119 |
| Browser extension | Basic | ₹149–249 / $2–4 | ₹1,299–1,999 / $15–25 | ₹2,999–3,999 / $39–59 |

These are starting points to test, not recommendations. The correct price is the one
your customers pay without complaining and you can support profitably.

## The arithmetic you must do first

```
net per sale = price − provider fee − tax obligations − refunds (~3–5%)
```

At ₹299 with Razorpay's ~2%: about ₹293 before GST and refunds. At $4.99 with Paddle's
5% + $0.50: about $4.24. Gumroad at 10% + $0.50 on $4.99: about $3.99.

That difference is why provider choice matters more than price at low volume — and why
Gumroad is the right first step for a product you have not validated.

## Break-even

Write this down before you launch:

```
customers needed = monthly costs ÷ net per sale
```

If hosting is ₹0 and the only cost is your time, break-even is the first customer. If
you add a domain (₹1,000/year) and an Apple account ($99/year), you need roughly 3–5
annual sales to cover the year. Know that number; it stops you from quitting in week 3.

## What to test, in order

1. **Does anyone pay at all?** One price, one product. Ten sales tells you more than a pricing survey.
2. **Monthly or annual?** If more than 40% pick annual, your monthly is too expensive relative to it.
3. **Where is the ceiling?** Raise the price 30% for new customers only. If conversion holds, repeat.
4. **Does the free tier convert?** Track free → paid. Under 1% usually means the free tier is too generous or the paywall is invisible.

## Honest framing for the product page

- State what the free tier includes and what it does not. Do not hide the limit until the user hits it.
- Show the price including tax where you can.
- Say plainly that prices may change, and honour the price existing customers signed up at for at least a year.
- If a feature is planned but not built, do not list it. "Coming soon" on a paid page is a refund request.
