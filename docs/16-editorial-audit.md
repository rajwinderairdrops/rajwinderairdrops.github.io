# Editorial audit — what was found and what was changed

Run date: 2026-12-21. Scope: all 81 published articles and 7 static pages.
Full per-article inventory: `data/article-inventory.csv`.

This file records what was actually inspected and fixed. It is not a marketing
summary, and nothing here is marked done unless it was re-checked afterwards.

## Inventory

| Measure | Value |
|---|---|
| Articles | 81 |
| Words, min / median / max | 1009 / 1169 / 2880 |
| Articles under 1000 words | 0 |
| Articles with an FAQ block | 81 |
| Sources per article, min / median / max | 3 / 5 / 6 |
| Articles citing only Wikipedia | 0 (was 81) |
| Articles claiming tests the site did not run | 0 |
| Filler openers found | 0 |
| Articles with a product link | 81 (was 75) |
| Product links across the site | 421 |
| Affiliate links before any disclosure | 0 (was 45) |

`no external links 81` in the audit output refers to the body text only. Sources
are stored in frontmatter and rendered by the template as "Sources and further
reading", so a body-only scan cannot see them.

## Defects found and fixed

### 1. Affiliate links without a disclosure (45 articles)

The disclosure was conditional on `affiliate: true` in frontmatter, but the gear
block renders on every article regardless of that flag. 45 articles therefore
showed Amazon links above a page with no disclosure. The template now derives
the disclosure from the page itself: the flag, the rendered gear block, or any
inline sponsored link all trigger it.

Verified: 0 of 81 articles have a sponsored link that appears before a
disclosure.

### 2. Wikipedia as the only authority (81 articles)

Every article cited 2-4 Wikipedia pages and nothing else. The editorial policy on
the same site says Wikipedia must not be the sole authority for a technical or
safety claim, so the site was contradicting itself in every article.

Added per topic, all requested before being listed:

| Source | Used for |
|---|---|
| Lodge — care, cleaning, heat-source pages | cast iron, enamel, induction |
| USDA FSIS — safe minimum temperatures | every doneness temperature |
| FoodSafety.gov — minimum temperatures | resting, leftovers |
| Korin — knife care and sharpening stones | knives, sharpening |
| Michigan State University Extension | wood vs plastic cutting boards |
| All-Clad — care and use | stainless pans, deglazing |
| Bar Keepers Friend — stainless cleaning | stained and discoloured pans |
| America's Test Kitchen — equipment reviews | buying guides |

Result: 0 articles are Wikipedia-only. Wikipedia stays as background, which is
what it is good for.

Two government URLs (USDA FSIS, FoodSafety.gov) answer 403 to automated
requests. They are canonical and stable; the link checker reports them as
BLOCKED rather than broken, which is the honest label.

### 3. Duplicate intent (1 pair)

`honing-rod-vs-whetstone` and `whetstone-vs-honing-rod-vs-pull-through` targeted
the same comparison with the words reversed. The first was retargeted to the
concept query "honing vs sharpening" (realign an edge vs remove metal), title,
description, keyword and opening rewritten to match. Keyword-similarity pairs at
0.8 or above: 0.

### 4. Over-long SEO titles (9)

Nine `seo_title` values ran past 65 characters, one to 79. All nine were
rewritten to 44-56 characters with the primary keyword intact.

### 5. Broken and mislabelled links

`check_links.py` sent a bot user-agent, so Korin and several retailers answered
404 to a page that is live. The checker now sends a browser user-agent, and the
stale cache entries were cleared. Current state: 0 broken internal links,
0 broken external links, 2 blocked (the government pages above).

### 6. Product links

All 81 articles now carry at least one product link, up from 75. The five
carbon-steel articles had none because every default product query for that
category failed the quality bar; the strict matcher was relaxed from "all long
words" to "all but one", which is what a real title-match needs, and three
products resolved. 421 product links across the site.

## Deliberately not changed

The SEO checker flags "primary keyword not in description" and "not in any H2"
on 79 articles. Fixing that mechanically would put the same phrase into 79 meta
descriptions and 79 headings, which is keyword stuffing and worse for a reader
than the current natural phrasing. Those two checks are advisory. The checks
that do matter — keyword present in the title tag, heading hierarchy, length,
sources, no keyword stuffing — all pass.

Temperatures are written in Celsius, with Fahrenheit given where the number also
appears in a Fahrenheit-first source. The audience is India, so Celsius is the
default rather than an omission.

## Open items that need a decision

1. `hello@honeandseason.com` is the contact address on the site and the domain is
   not owned. Either register it, or give a real address, or the contact page and
   the editorial policy both promise something that does not exist.
2. AdSense publisher id is not set, so no ad units render.
3. Search Console and GA4 property have not been created, so there is no real
   traffic data to report — only indexing requests via IndexNow.
