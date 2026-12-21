# Affiliate programs: what to apply for, in what order

Status: infrastructure built and live. Nothing earns until a tracking ID is pasted into `data/affiliates.json`.

## How the system works

Every article renders a "Gear for this job" block with five items, chosen by category. The link is built from `data/affiliates.json`:

```
{program.base}?{query_param}={product query}&{tag_param}={your tag}
```

Until a tag is set, links are plain marketplace searches. They work, they help the reader, and they earn nothing. That is deliberate: no broken links, no fake tracking IDs.

To activate, set one field:

```json
"programs": { "amazon": { "tag": "yourtag-21" } }
```

Then rebuild and redeploy.

## Apply in this order

### 1. Amazon Associates — do this first

- Sign up: https://affiliate-program.amazon.in/ (India) or https://affiliate-program.amazon.com/ (US)
- Commission: roughly 1-9% by category; kitchen and home are around 4-5%. Rates change, so confirm on the dashboard.
- Cookie: 24 hours.
- Requirement: you must make 3 qualifying sales within 180 days of approval or the account is closed. This is the real hurdle for a new site.
- Why first: the widest product coverage, and readers already trust the destination.

Practical note: apply once the site has some organic traffic. Applying at zero traffic usually means rejection, and reapplying is slower than waiting.

### 2. Cuelinks or EarnKaro — the India shortcut

- Cuelinks: https://www.cuelinks.com/
- EarnKaro: https://earnkaro.com/
- These are aggregators. You join once and get links for Flipkart, Myntra, Ajio, Tata Cliq and many others without separate applications.
- Commission: a share of the merchant's rate; lower than going direct, but approval is easier.
- Why second: it covers Flipkart, which Amazon does not, and approval is faster than brand programs.

### 3. Brand programs — only once there is traffic

Cookware and knife brands run their own programs through networks such as Impact, CJ, Awin and Rakuten. These pay better than marketplaces but usually require a working site with traffic and a content review.

Do not apply before the site has steady organic traffic. A rejection is recorded and reapplying takes longer.

## What not to do

- Do not buy traffic to hit Amazon's 3-sale threshold. It violates the operating agreement and accounts are closed for it.
- Do not add affiliate links to articles that do not mention the product. Google treats that as thin affiliate content, and AdSense reviewers do too.
- Do not claim hands-on testing you have not done. The gear block says so explicitly, and the editorial policy says the same.
- Do not hide the disclosure. It sits inside the block, above the links.

## Tracking what earns

`data/affiliates.json` records the programs. Clicks are not tracked client-side — adding a click tracker means cookies and a consent banner, which is a larger change. Start with the network's own dashboard: it reports clicks and conversions per link.

## Current state

| Item | Value |
|---|---|
| Articles with a gear block | 46 of 46 |
| Products per article | 5 |
| Link attribute | `rel="sponsored nofollow noopener"` |
| Disclosure | Inline, above the links, plus the disclosure page |
| Active program | Amazon (tag empty) |
| Earning | **0 — no tracking ID set yet** |
