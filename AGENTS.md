# AGENTS.md

Repository memory for anyone (human or agent) working here.

## What this is

A static publication about kitchen knives and cookware. Node builds `dist/` from markdown. Python handles research, analysis and publishing. Deployed to Cloudflare Pages. No server at request time.

## Commands

```bash
npm ci
npm run build      # -> dist/
npm run dev        # build + serve :12000
npm run all        # images, build, SEO, gate, links, dashboard, tests
npm test           # build + structural tests
npm run admin      # local CMS on :12000 (token printed)
```

`npm run all` is the definition of "green". If it fails, the change is not done.

## Rules that exist for a reason

**Never publish below the gate.** `pipeline/quality_gate.py` exits non-zero under 75. Fix the article, do not lower the threshold.

**Never claim testing or experience that did not happen.** The editorial policy is enforceable: no "we tested", no invented measurements, no fake star ratings. Buying guides are spec-based and say so explicitly in the body.

**Every factual claim gets a source.** `sources:` in frontmatter, and `check_links.py` verifies the URLs resolve.

**The humanizer record must be truthful.** `pipeline/humanizer.py` writes a status into each article's frontmatter. `not_run` and `blocked_by_service` are honest outcomes. Do not edit them to look better.

**Do not bypass access controls.** No CAPTCHA solving, no login walls, no paywall circumvention, no rate-limit evasion. The adapter stops and records why.

**One intent per article.** `data/calendar.json` maps every planned article to a distinct search intent. Two articles answering the same question is cannibalisation; merge them.

## Architecture notes

- `SITE_URL` is the single source for canonicals, sitemap, RSS and JSON-LD. Never hardcode a domain elsewhere.
- `dist/` is deleted at the start of every build. Do not "fix" this; it prevents stale pages.
- Internal linking is automatic at build time (`site/lib/markdown.mjs`), capped per article, and skips existing links and headings. Hand-written links are still better where they exist.
- The in-page featured image is art-only; the OG image carries the title. Do not re-add the title to the in-page image.
- Comments degrade to an email fallback when Supabase is not configured. Keep that behaviour.

## Content conventions

- Frontmatter schema is in README.md. `category` must match a slug in `site/config.mjs`.
- `seo_title` ≤ 65 characters; `description` 110–165; `title` is the H1 and may be longer.
- Body starts with `##`, never `#` — the template renders the H1.
- Sentence rhythm matters: the analyser flags a standard deviation below 4 words. Vary short and long sentences deliberately.
- Tables are used for comparisons, not decoration.
- British spelling in prose ("seasoning", "aluminium"), but keep quoted product names as they are.

## Gotchas

- New post → run `npm run images` before building, or the gate fails on a missing image.
- Renaming a slug breaks inbound links; add a rule to `public/_redirects`.
- `data/link_cache.json` caches external checks for 7 days; delete it to force a refresh.
- Supabase free projects pause after a week of inactivity.
- The admin server is local-only. Do not deploy it.

## monetization/ — the sales module

An independent, dependency-free module for selling software. It does not import the
site and the site does not import it. Keep it that way; it is meant to be copied into
the next product.

- `src/catalog.js` is the only file you edit per product.
- Gate on **entitlements** (`pro`, `cloud_sync`), never on plan IDs.
- Webhook verifiers take the **raw body**. Re-serialising JSON breaks every HMAC.
- `store.markEvent()` is what stops a retried webhook double-granting access.
- Licence tokens are Ed25519. Private key server-side only; products embed the public key.
- Never invent a checkout URL. If unconfigured the server returns 501 and names the env var.
- `node monetization/test/run.js` runs 36 tests with real crypto and a real HTTP server. CI runs it.
- Research in `monetization/research/` marks each claim **verified** or **unverified** with the fetch date. Keep that convention when updating it.
- RevenueCat web billing cannot sell to India-based customers; mobile IAP is unaffected. See `research/01-billing-india.md` before choosing a provider.

## Content workflow

- Write → gate → expand if thin → rebuild → test. The quality gate blocks deploys below 75, so a short article fails loudly rather than shipping.
- New articles land at ~750 words on first draft. Premium long-form here means 1,000+. Expect to add real sections (diagnosis tables, failure modes, safety detail), not filler.
- `pipeline/humanizer.py queue` writes one paste-ready file per article; `import <slug> <file> --service NAME` accepts the result only if numbers, links, headings and the primary keyword survive. Never mark an article humanised without that check passing.
- Buying guides must state that no hands-on testing was done. Do not invent scores or winners.

## Deployment

- Live at https://rajwinderairdrops.github.io, built by `.github/workflows/pages.yml` on push to `main`.
- The repo is named `rajwinderairdrops.github.io` on purpose: Pages serves it at the domain root, so absolute links work without base-path rewriting.
- Pages `build_type` must be `workflow`. If it reverts to `legacy`, Jekyll publishes the repo root and the live site shows the README instead of the built site.
- The Cloudflare workflow is manual-only; it fails on every push otherwise.
- Two repositories. This one holds the source; `pages` (remote) is
  `rajwinderairdrops.github.io`, where `pages.yml` builds `dist/` and publishes it.
  `ship.py` pushes to both. Deleting `pages.yml` here deletes it there and stops
  every production rebuild, which is exactly what happened once.
- `pages.yml` carries `if: github.repository == 'rajwinderairdrops/rajwinderairdrops.github.io'`
  so it skips here, where Pages is not enabled and the job could only fail.
- Every page has `<meta name="build-id">` and `ship.py` compares it with the live
  homepage. HTTP 200 across the sitemap proved nothing while Pages served a stale
  build; the stamp is what proves the new content is live.

## Paused state (2026-12-21)

Work stopped by the owner, to resume later. Nothing is broken; everything below is committed locally.

- Live site: 81 posts. Local repo: 91 posts, built and passing (`quality_gate` PASS, `tests/test_site.py` 13212 checks).
- Two unpushed commits: `8054659` (dutch oven, cleaning kit, honing rod, knife block, Japanese knife), `ee23ce8` (wok/skillet accessories, strop, knife care, board care).
- Push is blocked: the GitHub token in this environment has no scopes (`x-oauth-scopes:` empty), so `git push` returns 403 on both remotes. Re-authorise GitHub with `repo` scope, then run `python3 pipeline/ship.py "message"`.
- The 10 new pages already have 5-6 resolved Amazon cards each with live ratings, plus inbound links from 14 existing articles.
- Blog automation is disabled on purpose: its runs failed with "Git provider authentication failed" for the same token reason.

## Deploy blocker (2026-12-22)

The workspace GitHub token is read-only: `git push` returns 403 and the
REST API returns "Resource not accessible by integration" for both
`rajwinderairdrops.github.io` and `hone-and-season`. Nothing can be
published until a token with `Contents: write` is supplied.

State: 111 articles built locally, 888 affiliate links, 81 live.
Commits waiting to ship: 8054659, ee23ce8, 9d2f453, 65d86bd, 781f598.

To ship once a token exists:

    GITHUB_PUSH_TOKEN=... ./deploy.sh

`hone-and-season-site.zip` in the repo root is the same build, deployable
by drag and drop on any static host.

## Checkpoint 2026-12-22 (site live, 111 articles)

Everything below is verified, not assumed:

* 111 articles live, 127 sitemap URLs all 200 with h1 + canonical + JSON-LD.
* 911 affiliate links, 5-16 per article, all real /dp/ listings.
* Every article 1,002 words or more; 366 FAQ questions with FAQPage schema.
* IndexNow returned 200 for 127 URLs (Bing, Yandex, Naver, Seznam).
* Search Console property verified; the tag is now also a config fallback.
* Pinterest: 111 pins at /pins/, bulk sheet at /pinterest-bulk.csv.

Not done: GSC sitemap submission, Pinterest bulk upload, AdSense
application, and indexing itself (nothing ranks yet).

Full resume notes live in `docs/RESUME.md`.



## Checkpoint 2026-12-25 (Hindi desks + template shop, 145 articles)

* Two Hindi desks publish from cron automations: `/yojana/` and `/sone-chandi/`,
  5 + 5 a day, plus one fresh update per desk only when an official page
  changed. Job ids and the full pipeline live in `docs/RESUME.md`.
* `pipeline/interlink.py` must run before the gate; it is the only thing that
  writes the "और पढ़ें" block. `--check` fails when a published post is an
  orphan.
* Covers vary by `PALETTES[index % 12]`. Tall formats need the portrait branch
  in `make_featured`, otherwise the motif crosses the headline.
* `/templates/` is a shop front only: `buy_url` empty means "जल्द उपलब्ध".
  Never render a buy button for a product that does not exist yet.
* Payment and delivery stay with the marketplace (Payhip/Gumroad). The repo
  writes copy and pictures; it never handles money.
* Search Console is verified for `https://rajwinderairdrops.github.io/rajwinder-gpt-rewards/`,
  a different project, not for the articles site at the account root. Every
  sitemap submitted there resolves under that prefix, so `/sitemap.xml` and `/`
  report "Couldn't fetch" while the articles site is never read. The root
  property has to be added before any indexing request means anything.
* Ads: `data/ads.json` decides which slots render. A slot with no network
  configured is dropped silently, so an article can ship with two boxes instead
  of three. `articleTop`, `articleMid` and `articleEnd` must all be present in
  the Adsterra slot list.
* Extensions live in `extensions/<slug>/` as unpacked MV3 source; the marketing
  page is hand-written HTML in `public/extensions/e/<slug>/index.html` and must
  keep an `</h1>`, at least three `<h2>` and a `<footer>`, because
  `site/lib/extension-ads.mjs` injects the three Adsterra slots at those anchors.
* Every new extension ships a zip next to its page so it can be installed with
  "Load unpacked" without waiting for store review, and adds itself to
  `public/extensions/sitemap.xml` and the card grid in `public/extensions/index.html`.
* `node extensions/<slug>/test/*.js` runs in CI. Content scripts cannot use ES
  module imports, so shared helpers are duplicated there and a test enforces it.
* Paid tiers use `monetization/` for licence rules and Gumroad's
  `POST /v2/licenses/verify` from the service worker: verify once a week, seven
  days of offline grace, `subscription_cancelled_at` or `subscription_ended_at`
  drops the user back to free at the next check.
* Shared extension code lives in `extensions/kit/` (`license.js`, `dates.js`,
  `sync.mjs`). `sync.mjs` copies it into every extension's `src/lib/kit/` and
  `--check` fails when a copy drifts; run it after touching the kit. Extension
  code imports its local copy, so a packaged zip never reaches outside its folder.
* `python3 scripts/build-extension-zips.py` rebuilds every
  `public/extensions/e/<slug>/<slug>-<version>.zip` plus the direct-sale bundle
  in `public/extensions/bundle/`, and `--check` (run in CI) fails when a
  committed zip no longer matches its source. The same zip serves the store
  upload and a direct customer, so keep `test/` out of it.
* Store copy for each extension is written down in `docs/store/<slug>.md`
  (name, 132-character summary, full description, permission justifications,
  reviewer test steps). Fill those in before submitting to a store.
* Extensions that notify need `alarms` plus `notifications`, and the reminder
  must be idempotent per day: store a `<id>:<yyyy-mm-dd>` key before creating the
  notification, or every service-worker wake-up fires duplicates.
* `/media-studio/` is a static browser tool, not an extension: `public/media-studio/`
  holds `index.html`, `app.js` and `lib/` (`ops.js` maths, `pixels.js` filters on
  plain `{data,width,height}`, `pdf.js` a dependency-free JPEG-to-PDF writer,
  `plan.js` free/Pro gating). All of it runs on the visitor's device; the only
  network calls are pdf.js from jsDelivr and the optional Gumroad licence check.
* `tests/media-studio/run.js` tests the pure modules in CI; `/media-studio/selftest/`
  runs the same filters and the PDF writer in a real browser and prints PASS lines,
  which is the only place canvas behaviour is covered. Open it after touching
  `pixels.js` or `pdf.js`.
* Extensions ship as **free builds**: `FREE_BUILD = true` in `extensions/kit/license.js` makes
  `loadState` return Pro for everyone, so there is no trial, no licence box and no Gumroad call. The gate
  code stays intact and tested (`freeBuild: false` in tests exercises it) for a future direct sale.
  Store copy in `docs/store/` must stay free-only while this flag is true.
* The studio's global switch is `public/media-studio/config.json`, fetched at
  start-up; `DEFAULT_PLAN` in `plan.js` is only the fallback when that fetch fails.
  Flip it with `python3 scripts/studio-plan.py on|off --free resize,image-to-pdf`,
  or run the **Studio plan** workflow (`workflow_dispatch`, inputs `pro` and
  `free`) which commits the file and lets Pages deploy. Ship state is Pro off.
* `?admin=1` opens the owner panel: one button locks every tool and turns Pro on,
  a tick per tool opens it again instantly, and the panel prints the matching
  `config.json`. That preview lives in `media-studio-override` in the owner's own
  storage and is only read when `admin=1` is in the URL, so a stale preview can
  never confuse a visitor or a future session.

## Checkpoint 2026-12-30 (free extensions + Media Studio + one-button switch)

**Owner's standing instruction: everything ships free.** No paid tier, no licence key, no Gumroad
product, for the five extensions or for Media Studio. Free builds are the only builds.

Shipped and live:

- **Media Studio** at `/media-studio/` — 11 browser-only tools (resize, convert, compress, watermark, scan,
  enhance, image to PDF, PDF to image, video convert, Reel compressor, icon pack), plus `/media-studio/privacy/`
  and `/media-studio/selftest/`. PRs #54 and #55. Free: `public/media-studio/config.json` has
  `proEnabled: false`, and the switch to change that is `python3 scripts/studio-plan.py on|off --free <ids>`
  or the **Studio plan** workflow. The owner panel lives at `?admin=1`: one button locks everything, one tick
  opens a single tool.
- **Five extensions, free builds** — ai-limit-guard, invoice-maker, text-expander, expiry-tracker,
  compliance-calendar. PR #56. `FREE_BUILD = true` in `extensions/kit/license.js` makes `loadState` return Pro
  for everyone: no trial, no key field, no `api.gumroad.com` call, so the zips make zero network requests.
  Landing pages, bundle README and `docs/store/` are free-only copy.

Where the work stopped (owner does this next, not the agent):

1. Edge Add-ons, Opera and Firefox AMO uploads. Chrome is deliberately skipped. Same zip for all three.
2. Five screenshots per extension at 1280x800; the shot list is in each `docs/store/<slug>.md`.
3. Copy for every field is already written in `docs/store/<slug>.md` — name, 132-char short description,
   full description, permission reasons, reviewer steps.

Checks worth running after any change:

```
node extensions/kit/test/run.js            # 17
node extensions/{ai-limit-guard,invoice-maker,text-expander,expiry-tracker,compliance-calendar}/test/run.js
node extensions/ai-limit-guard/test/integration.js
node tests/media-studio/run.js             # 26
python3 scripts/build-extension-zips.py --check
node site/build.mjs && python3 pipeline/check_links.py --internal && python3 tests/test_site.py
```

## Checkpoint 2027-01-01 (sone-chandi desk saturated, five new angles)

* The desk now has 39 articles. The obvious pool topics were all taken before this run, so a
  new gold/silver article has to answer a *different* question, not restate the counter story.
  What shipped: silver coins, solder and plating inside a hallmarked piece, jadau stone weight,
  selling silver, and the gold-silver ratio as arithmetic.
* `bis.gov.in` page bodies are not in the HTML any more. The WordPress REST API is:
  `https://www.bis.gov.in/wp-json/wp/v2/pages?slug=<slug>` returns `content.rendered`.
  The FAQ page is a `[faq cat_id="3"]` shortcode, so its text is not in the API either —
  use the hallmarking brief PDF instead (`/wp-content/uploads/2020/12/brief-on-Hallmarking.pdf`).
* `rbi.org.in` is an Angular app now: curl gets a shell with no article text, and its search
  needs JavaScript. Do not write an RBI-dependent piece without the circular text in hand.
* `india.gov.in` answers 200 but says "currently under technical maintenance"; `nsiindia.gov.in`
  does not answer at all. Both are unusable as citations on those days.
* `node_modules` is a symlink to `/workspace/project/node_modules`, which does not exist in the
  sandbox. `npm ci` before every `node site/build.mjs`, then `rm -rf node_modules &&
  git checkout -- node_modules` before committing.
* Another desk merging mid-run is normal. When the async merge answers "merge conflicts",
  reset onto `origin/main`, re-copy only your own posts and images, re-run interlink + build +
  gate + tests, and force-push the same branch so the PR updates in place.

## Checkpoint 2027-01-01 (second run: one dated update per desk)

* `rbi.org.in` press-release *pages* do render as plain text over curl even though the site is an
  Angular shell elsewhere. `https://www.rbi.org.in/press-releases/<slug>` gave the full SGB
  redemption release including the rupee figure in words. Try the page URL before deciding RBI is
  unusable; the FAQ pages (`Scripts/FAQDisplay.aspx`) are still blocked by the F5 "Request Rejected"
  filter.
* PIB Hindi releases have their own PRID from the English one (`2357812` vs `2357751` for the same
  UIDAI order). `PressReleasePage.aspx?PRID=<hindi id>` renders the Hindi text.
* IBJA's daily page prints **two** values per metal — AM and PM. The PM column is the closing price,
  and the SGB redemption formula uses closing prices only. Averaging the AM column gives a different
  (wrong) number: for 29-31 Dec 2026 it is 1,24,301 instead of 1,23,541 per 10 g.
* `interlink.py --check` strips the interlink block before counting links, so a post whose only
  internal links sit inside the block reads as an orphan. Three `tech` Aadhaar posts are in that
  state on `main` and CI does not run `--check`, so it does not block a merge; report it, do not
  bundle a fix into an unrelated PR.
* Both PRs of this run merged with the async API, but a `create_pr` PR arrives as a **draft** and
  `merge-async` answers `Pull request is in draft`. Run `gh pr ready <n>` first.


## Checkpoint 2027-01-01 (finance desk rows 11-13)

* `services.rbi.org.in/content/api/v1/<slug>?lang=en` returns the JSON body of any
  notification; the legacy `/Scripts/BS_ViewMasDirections.aspx?id=` URLs are still behind the
  F5 filter, so fetch by slug instead of scraping the ASPX page.
* `sebi.gov.in` *page* HTML is thin ("what you will learn" intros). The citable SEBI text for
  mutual funds is the PDF at `sebi.gov.in/sebi_data/faqfiles/sep-2024/1727242783639.pdf`
  (FAQs for Mutual Fund Investors, updated 31 Aug 2024). `pip install pypdf` and extract; it
  states plainly that no guaranteed/indicated return and no capital guarantee is offered, plus
  expense ratio, entry/exit load and the six-level risk-o-meter.
* `pipeline/make_images.py` rebuilds all 234 posts and needs a few minutes; redirect it to a log
  and wait, otherwise it looks like a no-op because nothing is written until the end.
* `npm ci` replaces the tracked `node_modules` symlink with a real directory, so `git status`
  shows `D node_modules`. `rm -rf node_modules && git checkout -- node_modules` before committing.
* `interlink.py` rewrote seven existing posts when three finance articles were added, so a
  content PR always carries those diffs; they are the "और पढ़ें" blocks, not edits to the prose.
* Desk plan bookkeeping (marking rows published) landed in a second docs-only PR, because the
  date can only be written once the pages are verified live.

## Checkpoint 2027-01-02 (tech desk rows 25, 26, 28)

* Published `phone-ka-backup-kaise-le`, `naye-phone-mein-purana-data-kaise-le` and
  `mobile-number-port-kaise-kare`. All three verified live: HTTP 200, three ad units
  (`ad--articleTop/Mid/End`), in the sitemap, IndexNow 200 for 341 URLs.
* `support.google.com/android/answer/<id>?hl=en` renders the whole article body over curl,
  including the "Important" boxes and the step lists. The help-centre landing pages
  (`/android/`, `/android/search?q=`) do not: they are JS apps and return no article links,
  so find the answer id another way and curl it directly.
* `trai.gov.in/faqcategory/mobile-number-portability` is the citable MNP page: full FAQ text
  with UPC rules, 3/5/15 working days, the 4-hour outage window, 4/30-day UPC validity and
  the ₹6.46 charge. `trai.gov.in/telecom/mobile-number-portability` is only a document listing.
* Blocked again on this date, each checked rather than assumed: `myaadhaar.uidai.gov.in` and
  `myaadhaarbeta.uidai.gov.in` time out (4th run), `web.umang.gov.in` / `faq.whatsapp.com` /
  `cybercrime.gov.in` are JS shells, `sancharsaathi.gov.in` and `npci.org.in` return 403,
  `cert-in.org.in` serves a frameset and both `s2cMainServlet?pageid=PUBADV01` and
  `/SecurityofPC/SPC_colored_English/large/index.html` time out.
* `rbi.org.in` itself loads (Drupal), but `/financialeducation` carries only the Financial
  Literacy Week 2026 KYC material and `/financialeducation/fame` describes the booklet; there
  is no OTP-scam or loan-app page to quote. `/search/node?keys=` is a 404.

## Checkpoint 2027-01-02 (finance rows 14-16: loan transfer, term vs endowment, health claim)

* `rbi.org.in` legacy `/Scripts/BS_ViewMasDirections.aspx?id=` and `/Scripts/NotificationUser.aspx?Id=`
  302 to the homepage now. Use `/notifications/<slug>` instead; the page body is only a PDF link,
  and the text lives at `https://media.rbi.org.in/notifications/<yyyy-mm>/<name>.pdf`. `pip install pypdf`
  then extract. The master-directions index is 38 pages of 12 items, so page it and grep the
  slugs rather than guessing ids.
* (Commercial Banks – Responsible Business Conduct) Directions, 2025 is the one file that carries
  fair lending practice, KFS and penal charges together. Para 344 = 21 days to answer a transfer
  request; para 348 + Annex XIII = the KFS form (proposal number, 3-working-day validity, APR
  computation sheet, "any charge not in the KFS cannot be levied"); Annex XIII Part 2 asks whether
  the loan may be transferred or securitised.
* `policyholder.gov.in` (IRDAI's consumer site) renders full article text over curl, unlike
  `irdai.gov.in`. Strip the shared navigation by cutting at `<main>`; the product pages
  (`what-life-insurance-to-buy`, `free-look-period`) and the claim pages are short but quotable.
* IRDAI PDFs sit under `irdai.gov.in/documents/<id>/<id>/<name>.pdf/<uuid>?version=1.0&download=true`
  and answer 200 with `application/pdf`. The Master Circular on Health Insurance Business
  (29-05-2024) has the claim numbers: cashless authorisation ≤1 hour (15b), discharge authorisation
  ≤3 hours (16a, delay cost on the insurer), no repudiation without PMC/CRC (17a), documents pulled
  from the hospital by insurer/TPA (17c), 60-month moratorium (13), Ombudsman award in 30 days with
  ₹5,000/day penalty (20).
* Fixed in this run: the engine gives 92 without `faq:` and 100 with it, and 225 of 245 posts carry
  FAQ entries, so write three FAQ answers from the same source rather than shipping the template-only shape.
