# Resume here

Last checkpoint: 2026-12-25.

Read this first. It is the shortest path back to a working session.

## Where the project stands

| Thing | Value |
|---|---|
| Live site | https://rajwinderairdrops.github.io |
| Source repo | `rajwinderairdrops/hone-and-season` |
| Pages repo | `rajwinderairdrops.github.io` (Actions builds `dist/`) |
| Published articles | 145, all live (111 English kitchen, 9 yojana, 8 gold, rest earlier) |
| Affiliate links | 911 across the site, 5 to 16 per article, median 7 |
| Words per article | minimum 1,002, median 1,122 |
| Unique products | 80, each resolved to a real Amazon.in listing |
| Affiliate IDs | Amazon `raju369blog-21`, EarnKaro `5873728` |
| FAQ questions | 366 with FAQPage schema |
| Pinterest assets | 111 pins at `/pins/`, sheet at `/pinterest-bulk.csv` |
| IndexNow | 127 URLs submitted, HTTP 200 |

## Verified state (re-run any of these to confirm)

```
node site/build.mjs                 # 111 posts, 137 tags, 7 pages -> dist/
python3 pipeline/quality_gate.py    # RESULT: PASS
python3 tests/test_site.py          # 15598 checks, 0 failures
python3 pipeline/indexnow.py        # 200 for 127 URLs
```

Every sitemap URL returned 200 on the last live check, with h1, canonical
and JSON-LD present on all of them.

## What is not done

1. **Google Search Console sitemap submission.** The property is already
   verified (meta tag `Q5GH8q9tsP9yQVISvZ-5b46ODKvR2PVyrzs4H-ii78E`, also
   hardcoded as a fallback in `site/config.mjs`). Someone has to click
   Sitemaps, submit `sitemap.xml`, and use URL Inspection, Request Indexing.
2. **Pinterest bulk upload.** Six boards must exist with these exact names:
   Kitchen Gear Buying Guides, Knife Skills & Care, Cast Iron Cooking,
   Carbon Steel Pans, Kitchen Care & Repair, Stainless Steel Cooking.
   Then Create, Bulk create Pins, upload `/pinterest-bulk.csv`.
3. **Indexing.** As of this checkpoint the site appears in neither Google
   nor Bing results, including `site:` queries. IndexNow accepted the URLs;
   the crawl is the search engine's decision. Expect 3 to 14 days.
4. **Monetisation.** AdSense has not been applied for. Layout and
   disclosures are in place.

## Deploy

Pushing `main` to the pages repo triggers the Pages workflow. Pushing to
`hone-and-season` is optional and keeps the source copy in sync.

```
git push pages main
git push origin main
```

The workspace token was read-only. A fine-grained token with Contents:
read and write was supplied in the 2026-12-22 session and used for the
pushes. If it has been revoked, create a new one and either paste it for
the session or set it as `GITHUB_PUSH_TOKEN` and run `./deploy.sh`.

## Next session, in order

1. Check indexing: `site:rajwinderairdrops.github.io` on Bing and Google,
   plus Search Console coverage. Record real numbers, do not estimate.
2. If pages are indexed but not ranking, the lever is breadth of phrasing:
   add two alternate-phrasing questions to each article's FAQ (366 today).
3. Apply to AdSense once at least a handful of pages show impressions.
4. Turn on the daily automation (`pipeline/daily.py`) for up to five
   articles a day, with the quality gate blocking publication.
5. Build backlinks by answering real questions on Quora and Reddit, linking
   only where the article actually answers the question.

## Known traps

- `pipeline/expand_products.py` writes frontmatter with `"---\n"`; the
  older `"---"` form produced `---title:` and silently dropped ten posts
  from the build. Do not reintroduce it.
- Amazon resolution returns 503 when hammered. Space the runs out; a
  blocked run leaves `status != picked` entries that the expander skips.
- `promotion/pins` is generated. Regenerate with
  `python3 pipeline/promo_kit.py` after adding posts; it needs Pillow.

## 2026-12-24 checkpoint

- Published 2: `enameled-vs-bare-cast-iron` (98.2) and `restoring-a-vintage-cast-iron-skillet` (100.0). Site now 113 posts.
- Gates: quality gate PASS (min 86.0), SEO average 91.9, internal links 0 broken, build 113 posts, 15865 site checks 0 failures.
- Deployed both URLs (200 + correct H1), IndexNow 200 for 171 URLs, Pages repo pushed as `81687dd`.
- Removed the stale `how-to-clean-stainless-steel-pans` brief: the article was already live and the calendar still said queued. Calendar now marks it published.
- Next: `three-ply-vs-five-ply`, `how-to-deglaze-a-pan`; add a slug-exists guard to `pipeline/daily.py`; three orphan briefs for published slugs can be deleted.


## 2026-12-25 checkpoint (two Hindi desks, template shop)

Hindi desks now publish themselves. Counts at this checkpoint: `/yojana/` 9
articles (5 written by the daily automation and merged on its own), `/sone-chandi/`
8, site total 145.

**Automations that do the writing** (all cron, all in the owner's account):

| Job id | What it writes | IST |
|---|---|---|
| `c6609a6a-b3d2-414a-9338-2d7997227b6f` | 5 yojana guides | 11:00 |
| `8d640eb7-4e30-44d3-a018-4bc9b9a297ab` | 5 gold and silver guides | 11:15 |
| `c2c89520-44f0-4838-b2f2-c2f1eaa04a18` | 1 fresh update per desk, only if an official page changed | 12:45 |

Each prompt carries the same pipeline: write, images, `interlink.py`, gate 85+,
build, tests, PR, wait for CI, squash merge, confirm the live URL returns 200,
append to `data/daily-report.md`.

**House rules that the pipeline now enforces, not just asks for:**

* `interlink.py` writes a `<!-- interlink:start -->` block with the three
  closest posts; Hindi links only to Hindi. It compares the whole file, so a
  re-run is a no-op.
* `quality_gate.py` blocks any published post with fewer than two internal
  links in the body.
* Covers take `PALETTES[index % 12]`, so neighbours never share a gradient.
  Portrait pins (`/templates/`) get their own layout: headline low, motif high.

**Template shop.** `/templates/` lists six Canva packs. `data/templates.json`
holds them; `buy_url` is empty on purpose, so the page shows "जल्द उपलब्ध"
instead of a buy button that goes nowhere. `pipeline/template_listing.py`
writes the listing copy into `data/listings/<slug>.md` plus two pins each.

**Open loops, in the owner's words: "kal karoonga".**

1. Gmail App Password (or a Brevo key) so the daily report can arrive by email.
   Without it the report stays a file in the repo.
2. Make one Canva pack (resume suggested), list it on Payhip, paste the link
   into `buy_url` for that pack.
3. Ad codes for any new network: the owner sends one code at a time.
4. Scale both desks toward 100 articles each. At 5 + 5 a day that is about
   three weeks; quality gate stays the brake, not the calendar.

**Resume commands.**

```
git pull
python3 pipeline/make_images.py         # 145 covers + brand assets
python3 pipeline/interlink.py --check   # every published post links onward
python3 pipeline/template_listing.py    # listings + pins for the shop
python3 pipeline/promo_kit.py           # 153 pins + bulk sheet for Pinterest
node site/build.mjs                     # 145 posts
python3 pipeline/quality_gate.py        # RESULT: PASS
python3 tests/test_site.py              # 0 failures
```

**Promotion is generated, not written by hand.** `promo_kit.py` now also copies
`public/pins/<slug>.png` and appends new rows to `public/pinterest-bulk.csv`,
keeping rows that are already there so the owner's existing boards stay put.
Hindi pins needed `title_font`, not the Latin serif - the first batch came out
as empty boxes.
