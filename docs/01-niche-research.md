# Niche Research & Selection — Hone & Season

Date: 2026-12-21 · Status: complete · Reproduce with `python3 pipeline/research_keywords.py && python3 pipeline/score_niches.py`

## 1. What was measured, and what was estimated

Being explicit about evidence quality matters more than a confident-sounding table.

**Measured (free, public, no API key, reproducible):**

| Signal | Source | What it proxies |
|---|---|---|
| `long_tail_count` | Google autosuggest, 5 seed variants + depth-2 expansion | Query variety and long-tail depth |
| `question_ratio` | Share of suggestions that are questions | Informational demand a new site can serve |
| `commercial_ratio` | Share containing best/buy/review/vs/price/cheap | Buying intent |
| `wiki_pageviews_6mo` | Wikimedia pageviews API | Broad topic interest (proxy, not search volume) |

**Estimated (labelled as such in `data/niche_research.json`):** competition, monetisation fit,
content feasibility. No free, no-key SERP, keyword-volume or CPC API was available in this
environment (Tavily quota exhausted; DuckDuckGo HTML blocked automated requests). Fabricating
volume/CPC numbers would have been worse than admitting the gap. These three inputs are expert
judgement on a 1–10 scale with a written rationale per niche, so you can audit and override them.

**Known limitations:** Wikipedia pageviews resolve to zero for topics without a canonical
article (e.g. "food dehydrator"), which understates interest. Autosuggest reflects relative
popularity, not absolute volume. Nothing here is a substitute for Google Keyword Planner or
Search Console data, which becomes available after launch.

## 2. Scoring model (0–100)

- **Demand, 0–35** — long-tail breadth (14), question ratio (9), log-scaled pageviews (12)
- **Commercial, 0–25** — measured commercial ratio (15) + estimated monetisation fit (10)
- **Competition, 0–25** — estimated, inverted (low competition scores high)
- **Feasibility, 0–15** — estimated: can original, verifiable, non-YMYL content be produced?

Deliberately, high volume alone cannot win: a 10/10-competition niche loses 25 points and
cannot rank first even with maximum demand. That is the point.

## 3. Results — all 50 candidates

| # | Niche | Total | Demand | Comm. | Comp. | Feas. |
|---|---|---|---|---|---|---|
| 1 | knife sharpening | 71.0 | 20.6 | 21.7 | 16.7 | 12.0 |
| 2 | carbon steel pan | 69.8 | 21.6 | 19.6 | 16.7 | 12.0 |
| 3 | bike maintenance | 64.1 | 19.1 | 20.5 | 13.9 | 10.5 |
| 4 | pressure cooking | 58.1 | 23.7 | 8.6 | 13.9 | 12.0 |
| 5 | espresso at home | 57.9 | 22.3 | 14.0 | 11.1 | 10.5 |
| 6 | composting at home | 57.4 | 16.8 | 10.7 | 19.4 | 10.5 |
| 7 | sewing machine | 56.8 | 14.6 | 22.1 | 11.1 | 9.0 |
| 8 | bread baking | 56.7 | 23.8 | 12.6 | 8.3 | 12.0 |
| 9 | food dehydrator | 56.5 | 15.7 | 16.4 | 13.9 | 10.5 |
| 10 | resume writing | 55.2 | 24.4 | 16.2 | 5.6 | 9.0 |
| 11 | cast iron cookware | 54.7 | 20.5 | 13.8 | 8.3 | 12.0 |
| 12 | food fermentation | 54.7 | 22.5 | 7.8 | 13.9 | 10.5 |
| 13 | woodworking | 54.6 | 15.6 | 18.9 | 11.1 | 9.0 |
| 14 | 3d printing | 54.1 | 16.1 | 13.7 | 13.9 | 10.5 |
| 15 | sourdough bread baking | 54.0 | 24.3 | 9.4 | 8.3 | 12.0 |
| 16 | hydroponic gardening | 53.2 | 14.5 | 17.1 | 11.1 | 10.5 |
| 17 | drone photography | 52.5 | 15.1 | 18.8 | 11.1 | 7.5 |
| 18 | mechanical keyboard | 52.0 | 14.7 | 17.2 | 11.1 | 9.0 |
| 19 | excel spreadsheet | 51.6 | 27.0 | 11.3 | 2.8 | 10.5 |
| 20 | van life | 51.5 | 15.4 | 15.9 | 11.1 | 9.0 |
| 21 | budgeting app | 50.5 | 16.1 | 19.8 | 5.6 | 9.0 |
| 22 | knitting | 49.3 | 16.2 | 13.0 | 11.1 | 9.0 |
| 23 | dog training | 49.3 | 16.2 | 17.3 | 8.3 | 7.5 |
| 24 | bike commuting | 48.9 | 12.5 | 9.2 | 16.7 | 10.5 |
| 25 | raised bed gardening | 48.4 | 14.1 | 12.7 | 11.1 | 10.5 |
| 26 | dehumidifier | 48.0 | 15.1 | 15.6 | 8.3 | 9.0 |
| 27 | meal planning | 47.7 | 19.7 | 9.2 | 8.3 | 10.5 |
| 28 | photography for beginners | 47.4 | 11.8 | 16.7 | 8.3 | 10.5 |
| 29 | container gardening | 46.8 | 16.7 | 8.5 | 11.1 | 10.5 |
| 30 | car maintenance | 46.7 | 16.1 | 14.8 | 8.3 | 7.5 |
| 31 | power tools | 45.8 | 16.2 | 13.7 | 8.3 | 7.5 |
| 32 | language learning app | 44.0 | 15.5 | 14.0 | 5.6 | 9.0 |
| 33 | backpacking gear | 43.3 | 13.7 | 16.6 | 5.6 | 7.5 |
| 34 | air purifier | 43.1 | 14.7 | 13.9 | 5.6 | 9.0 |
| 35 | ai productivity tools | 42.9 | 3.8 | 17.6 | 11.1 | 10.5 |
| 36 | mattress buying | 42.4 | 9.9 | 25.0 | 0.0 | 7.5 |
| 37 | password manager | 42.1 | 14.9 | 8.4 | 8.3 | 10.5 |
| 38 | cat care | 42.0 | 15.8 | 8.8 | 8.3 | 9.0 |
| 39 | note taking app | 41.7 | 13.8 | 9.0 | 8.3 | 10.5 |
| 40 | home server self hosting | 41.4 | 3.8 | 8.9 | 16.7 | 12.0 |
| 41 | home office ergonomics | 41.2 | 2.3 | 17.3 | 11.1 | 10.5 |
| 42 | index fund investing | 41.0 | 16.9 | 15.3 | 2.8 | 6.0 |
| 43 | houseplant care | 40.7 | 14.3 | 11.8 | 5.6 | 9.0 |
| 44 | standing desk | 40.7 | 14.7 | 11.4 | 5.6 | 9.0 |
| 45 | baby sleep training | 39.9 | 13.7 | 14.7 | 5.6 | 6.0 |
| 46 | video editing | 39.3 | 15.7 | 9.0 | 5.6 | 9.0 |
| 47 | mold in house | 37.6 | 16.6 | 7.9 | 5.6 | 7.5 |
| 48 | small apartment organization | 37.6 | 12.4 | 9.1 | 5.6 | 10.5 |
| 49 | sleep hygiene | 36.5 | 14.3 | 7.7 | 5.6 | 9.0 |
| 50 | credit score | 33.4 | 16.5 | 10.9 | 0.0 | 6.0 |

## 4. Decision

**Niche: the craft of kitchen blades and cookware — buying, seasoning, sharpening, maintaining,
and cooking on cast iron, carbon steel, and stainless steel.**

Not a single keyword; a tightly-related cluster where ranks 1, 2 and 11 of the analysis share one
audience, one affiliate market (whetstones, honing rods, pans, seasoning wax, chainmail scrubbers,
cutting boards) and one body of knowledge. Brand: **Hone & Season**.

Why this beats the alternatives:

1. **Two of the three strongest scores are the same site.** Knife sharpening (71.0) and carbon
   steel (69.8) are not separate businesses; they are adjacent shelves in the same store. Choosing
   one alone wastes the other's demand.
2. **The measured intent is unusually commercial without being competitive.** Knife sharpening
   shows the highest commercial ratio of all 50 candidates (0.39) and carbon steel 0.34, while
   both carry low estimated competition because the SERPs are still forum-led ("carbon steel pan
   reddit" and "best carbon steel pan reddit" both surface in autosuggest — a classic weak-SERP
   signal).
3. **The question space is deep and specific.** Real suggestions include "how to season carbon
   steel pan in oven", "carbon steel pan for eggs", "cast iron cookware health risks", "best cast
   iron cookware for induction cooktop", "knife sharpening angle". These are answerable,
   verifiable, and each is a genuine reader problem — not filler.
4. **No YMYL exposure.** The candidates that beat this cluster on raw demand (excel, resume
   writing) or money (mattress, credit score) are dominated by Microsoft, career brands, or
   finance/health review policies. A new site cannot win there, and I will not write content that
   pretends to give medical or financial advice.
5. **Content is verifiable from public sources.** Metallurgy, seasoning chemistry (polymerisation),
   edge geometry, and manufacturer care instructions are documented. That supports the honesty
   rule in this project: no invented testing, no fabricated statistics.

**Rejected with reasons:** composting (highest question ratio 0.52 and lowest competition, but
weak monetisation and thin affiliate market — kept as a future expansion), espresso (strong but
equipment-review incumbents), bike maintenance (good score, but a different audience and a
different affiliate catalogue; a candidate for a second site, not this one), mattress/credit
score/sleep (competition 8–10, YMYL).

## 5. Risks and mitigations

| Risk | Mitigation |
|---|---|
| I cannot physically test pans, so "we tested" would be a lie | Editorial policy bans first-hand testing claims. Buying guides are spec-based comparisons citing manufacturer data and named third-party sources |
| Health claims around iron/PFAS/ceramic coatings | Cite primary sources (WHO, FDA, manufacturers); no medical advice; flag uncertainty |
| Incumbent brands (Serious Eats, ATK, Lodge, Wirecutter) | Compete on specific long-tail problems and depth, never on head terms |
| Affiliate income is low per unit | Volume of long-tail + AdSense; realistic target is months away, not days |
| Seasonality | Cookware care is non-seasonal (unlike gardening) |

## 6. Monetisation path (no promises)

Amazon Associates (pans, stones, boards), then AdSense once traffic supports it, then a small
digital product (a sharpening/seasoning reference). Disclosed on every relevant page. No earnings
guarantee is made anywhere in this project.
