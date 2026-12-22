# Resume here

Last checkpoint: 2026-12-22.

Read this first. It is the shortest path back to a working session.

## Where the project stands

| Thing | Value |
|---|---|
| Live site | https://rajwinderairdrops.github.io |
| Source repo | `rajwinderairdrops/hone-and-season` |
| Pages repo | `rajwinderairdrops.github.io` (Actions builds `dist/`) |
| Published articles | 111, all live, all 200 OK |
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

## Extra income layers, considered

Amazon Associates is the active program. EarnKaro supplies the Flipkart
"also sold at" link. Cuelinks has a CID but its links redirect to
cuelinks.com/broken-links, so it must stay inactive until a real Link Kit
URL is confirmed in the dashboard.

Worth adding, in order of effort to payoff:

1. AdSense, once Search Console shows impressions. Needs `ads.txt` with the
   publisher ID and ad slots in the article template.
2. Flipkart Affiliate direct, if approved. Covers readers who will not use
   Amazon.
3. INRDeals or vCommission as a second Indian network for the same products.

Browser cashback extensions (Kickbacks and similar) do nothing for a
publisher: they attach an affiliate code in the shopper's own browser, so
the commission goes to whoever installed the extension, not to this site.

## Known traps

- `pipeline/expand_products.py` writes frontmatter with `"---\n"`; the
  older `"---"` form produced `---title:` and silently dropped ten posts
  from the build. Do not reintroduce it.
- Amazon resolution returns 503 when hammered. Space the runs out; a
  blocked run leaves `status != picked` entries that the expander skips.
- `promotion/pins` is generated. Regenerate with
  `python3 pipeline/promo_kit.py` after adding posts; it needs Pillow.
