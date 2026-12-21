# Monetisation

## What is already in place

- Affiliate disclosure page, linked in the footer of every page and shown in-article on any post with `affiliate: true`.
- Privacy policy covering cookies, analytics, and third-party advertising.
- Editorial policy stating how recommendations are made and that no first-hand testing is claimed unless documented.
- Ad-friendly layout: no interstitials, no sticky overlays, no misleading buttons, content-first template.
- Comparison tables and buying-guide structure that affiliate links slot into naturally.

## What is not in place

- No affiliate IDs, because no programmes have been joined.
- No ad code, because AdSense approval requires a live domain and traffic history.
- No revenue, because the site is not deployed.

## The realistic sequence

**Months 1–2: nothing but publishing.** No ads. AdSense on a site with no traffic and 11 articles is a rejection and a wasted review cycle. Use this time for 25–40 articles across the three clusters and for building Search Console history.

**Month 2–3: affiliate programmes.** Apply once you have 20+ articles, because most programmes review the site, not just the application.

| Programme | Requirements | Fit here |
|---|---|---|
| Amazon Associates | Approval, then 3 qualifying sales in 180 days or the account closes | Highest conversion for pans and stones; commission is low (1–4% in kitchen) |
| ShareASale / Awin / CJ | Site review, varies by merchant | Access to cookware brands Amazon does not carry |
| Direct brand programmes (e.g. cookware makers) | Usually want traffic evidence | Best rates, apply after you have data |
| Impact / Partnerize | Site review | Mid-tier brands |

**Month 3–6: advertising.** Apply to AdSense once you have steady impressions. Expect rejection the first time; the usual reasons are thin content, missing policy pages (already handled), or a domain that is too new.

**Month 6+: consider premium networks** (Ezoic, Mediavine, Raptive) only at their traffic thresholds — typically 10k sessions/month for the entry tier and far more for the top ones. Do not join a network that requires you to change your layout before you have tested whether ads earn more than they cost in page speed.

## Honest revenue arithmetic

Affiliate income is `sessions × affiliate click rate × conversion rate × average order value × commission`.

For a kitchen-gadget site with modest traffic:

| Sessions/month | Clicks (3%) | Sales (4% of clicks) | AOV | Commission | Monthly |
|---|---|---|---|---|---|
| 5,000 | 150 | 6 | $60 | 3% | ~$11 |
| 20,000 | 600 | 24 | $60 | 3% | ~$43 |
| 50,000 | 1,500 | 60 | $60 | 3% | ~$108 |

Display ads add roughly $3–10 per 1,000 sessions at low traffic, so 20,000 sessions might add $60–200.

**That is the honest shape of it.** USD 5–10/day ($150–300/month) is reachable, but it corresponds to roughly 20,000–50,000 monthly sessions with decent commercial intent, which is a 12–24 month project at 3–5 quality articles a week. Anyone promising faster is selling something.

The one thing that accelerates this: articles with genuine buying intent (`best X for Y`, `X vs Y`) rank for commercial queries, and those convert 5–10× better than informational ones. The calendar deliberately mixes both — informational articles earn links and trust, commercial ones earn money.

## What not to do

- No fake reviews, no invented star ratings, no "we tested" claims without a documented test.
- No purchased traffic, click farms, or traffic exchanges. This is the fastest route to a permanent ban and it is fraud.
- No doorway pages or near-duplicate articles targeting keyword variants.
- No hidden affiliate links or undisclosed sponsored content.
- No auto-playing video ads or intrusive interstitials that break Core Web Vitals.

## Measurement

Track in the dashboard and Search Console:

- Sessions and impressions per cluster (which of the three topics actually attracts readers)
- Affiliate clicks per article (needs a link-tracking parameter; add your affiliate network's sub-ID per article)
- Queries with high impressions and low CTR (title problems, not content problems)
- Articles with traffic but no affiliate clicks (wrong internal linking, or no commercial intent)

Review monthly and rewrite the worst-performing article rather than writing a new one. Fixing a page that already ranks is almost always cheaper than starting from zero.
