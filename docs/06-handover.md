# Handover

Status as of 2026-12-21.

## Verified working

These were run, not assumed.

| Item | Evidence |
|---|---|
| Site build | `node site/build.mjs` → 11 posts, 21 tags, 7 pages, 52 HTML files in 0.14 s |
| Test suite | `python3 tests/test_site.py` → 2,237 checks, 0 failures |
| Internal links | 48 checked against build output, 0 broken |
| External sources | 18 URLs fetched over HTTP, 0 broken |
| Quality gate | 11/11 published posts pass, average SEO score 87.6, lowest 84.2 |
| Admin CMS | Auth rejects unauthenticated (401), login sets cookie, dashboard renders live stats, `/api/refresh` runs the pipeline |
| Image pipeline | 11 featured + 11 OG + 11 640px variants + brand assets generated |
| Browser rendering | Homepage and article pages inspected at desktop width; TOC, breadcrumbs, dark-mode toggle present |
| Daily pipeline | Briefs written with live autosuggest questions; gate, links, publish, build, report all executed |
| Payload | CSS 20 KB (5 KB gzipped), JS 8 KB, 52 pages total 2.5 MB including images |

## Not done, and why

| Item | Blocker | What you need to do |
|---|---|---|
| Deployment to Cloudflare Pages | No Cloudflare credentials in this environment | Follow docs/03-deployment.md §2 (10 minutes) |
| Supabase comments + newsletter | No Supabase credentials | Create a free project, run `supabase/schema.sql`, set two secrets |
| Google Search Console | Requires your Google login | §4, then submit the sitemap |
| Analytics | Requires your Cloudflare or Google account | §5 |
| AdSense | Requires a live domain and traffic history | §6, but not before 20+ articles and 4–8 weeks of data |
| Affiliate income | Requires programme approval | docs/05-monetization.md |
| Remaining 29 articles | Writing, not code | Briefs are in `content/briefs/`; the calendar is in `data/calendar.json` |
| Real contact address and author bio | Needs your details | Replace placeholders in `content/pages/contact.md` and `site/config.mjs` |
| Custom domain | Purchase decision is yours | `honeandseason.com` appeared unregistered; verify before buying |

## Numbers

- 11 published articles, 12,537 words, average 1,140 words
- 40 topics planned, 11 published, 29 queued with intent mapping
- 3 topic clusters: knives and sharpening, carbon steel, cast iron (plus stainless and buying guides)
- 18 external sources, all resolving
- SEO score distribution: 7 A, 4 B, 0 C, 0 D

## The next five actions, in order

1. **Deploy.** Cloudflare Pages, connect the repo, build command `npm ci && node site/build.mjs`, output `dist`. You get a live `*.pages.dev` URL in about two minutes.
2. **Verify the live site.** Open it on a phone. Check an article, the TOC, search, dark mode.
3. **Search Console.** Verify with the meta tag, submit `sitemap.xml`, request indexing for the homepage and the three strongest articles.
4. **Write the next three articles** from `content/briefs/`. The briefs already contain the real questions people ask and the internal pages to link to.
5. **Decide on the domain.** Only after the free URL has been live for a week and you still want to continue.

## Things a future maintainer should know

- `SITE_URL` controls every canonical, sitemap entry and RSS link. Change it in one place only.
- The quality gate threshold is 75. Lowering it is a deliberate editorial decision, not a fix for a failing article.
- `content/briefs/` is generated, not hand-written. Regenerating overwrites nothing that exists.
- `dist/` is rebuilt from scratch on every build, so a deleted post cannot leave a stale page behind. This was a real bug caught by the tests.
- `data/link_cache.json` caches external link results for 7 days. Delete it to force a re-check.
- The humanizer records what happened in each article's frontmatter. If it says `not_run`, the article was not humanised by a service, and the record should stay that way.
- Nothing in this repository requires a paid service. If a future change introduces one, that is a decision to make explicitly.

## Blocker encountered during handover

The GitHub token available in the build environment is a fine-grained token without
repository-administration permission. It can read the two existing public repositories
but returns `403 Resource not accessible by integration` when asked to create a new one.
No code was pushed, and nothing was written to any of your existing repositories.

The local repository is committed on branch `main` with 112 tracked files. To publish it:

```bash
# Option A — CLI, from this directory
gh repo create hone-and-season --private --source=. --remote=origin --push

# Option B — create the empty repo at github.com/new, then
git remote add origin https://github.com/rajwinderairdrops/hone-and-season.git
git push -u origin main
```

A private repository is the safer default while the site is unlaunched; Cloudflare Pages
can connect to private repositories. Switch it to public later if you want the code to be
part of your public portfolio.
