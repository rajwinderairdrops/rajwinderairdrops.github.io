# Deployment

Everything here needs your accounts. Each section is ordered so you can stop after any step and still have a working site.

## 1. GitHub (5 minutes)

The repository should already exist if this was pushed for you. If not:

```bash
gh repo create hone-and-season --private --source=. --push
```

Then set the repository variable and secrets used by the workflows:

```bash
gh variable set SITE_URL --body "https://hone-and-season.pages.dev"
```

Secrets (Settings → Secrets and variables → Actions):

| Secret | Needed for | Where to get it |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | Deploy workflow | Cloudflare dashboard → My Profile → API Tokens → Create Token → "Edit Cloudflare Workers" template, then add **Cloudflare Pages: Edit** |
| `CLOUDFLARE_ACCOUNT_ID` | Deploy workflow | Cloudflare dashboard → Workers & Pages → right sidebar |
| `SUPABASE_URL` | Comments | Supabase → Project Settings → API |
| `SUPABASE_ANON_KEY` | Comments | Same page (the `anon` `public` key) |
| `CF_WEB_ANALYTICS_TOKEN` | Analytics | Cloudflare → Web Analytics → add site → token |
| `GSC_VERIFICATION` | Search Console | The `content` value of the verification meta tag Google gives you |
| `ADSENSE_CLIENT` | Ads, after approval | `ca-pub-...` |
| `NEWSLETTER_ENDPOINT` | Newsletter form | Formspree/Buttondown/your own endpoint |

None of these are required for the site to build. Missing ones simply disable that feature.

## 2. Cloudflare Pages (10 minutes)

**Option A — dashboard (recommended, no token needed):**

1. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git.
2. Authorise GitHub, pick `hone-and-season`.
3. Framework preset: **None**. Build command: `npm ci && node site/build.mjs`. Output directory: `dist`.
4. Environment variables: add `SITE_URL` = your final URL.
5. Save and deploy. First build takes about a minute.

**Option B — CLI:**

```bash
npx wrangler pages project create hone-and-season
npx wrangler pages deploy dist --project-name=hone-and-season
```

`wrangler login` opens a browser; it must be you.

### Custom domain

`honeandseason.com` showed no A record when checked on 2026-12-21, which usually means it is unregistered — verify before buying. Do not buy a domain until the free `*.pages.dev` site is live and you have decided to keep going.

1. Buy the domain wherever you prefer (Cloudflare Registrar sells at cost).
2. Pages project → Custom domains → Set up a domain.
3. If the domain is on Cloudflare, DNS is automatic. Otherwise add the CNAME Cloudflare shows you.
4. Set `SITE_URL` to the custom domain and redeploy. Canonicals, sitemap and RSS all follow it.

## 3. Supabase (10 minutes, optional)

Comments and newsletter are optional. Skip this and the site works with an email fallback.

1. Create a project at supabase.com (free, no card). Note the region — pick the one nearest your readers.
2. SQL Editor → New query → paste `supabase/schema.sql` → Run.
3. Copy Project URL and anon key into the two secrets above, or into `.env` for local builds:

```bash
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
```

4. Rebuild. The comment form appears on articles.

**Moderation:** Supabase → Table editor → `comments` → filter `status = pending` → set to `approved` or `spam`. The `comments_pending` view does the same thing as a query.

**Free-tier warning:** a project with no activity for a week pauses. If comments matter to you, open the dashboard weekly, or accept a short wake-up delay.

## 4. Google Search Console (10 minutes)

1. search.google.com/search-console → Add property → **URL prefix** → your domain.
2. Choose the **HTML tag** method and copy only the `content="..."` value.
3. Set it as the `GSC_VERIFICATION` secret, redeploy, then click Verify.
4. Sitemaps → add `sitemap.xml` → Submit.
5. URL Inspection → paste your homepage → Request indexing. Do the same for your three best articles. Do not request indexing for everything at once.

**Alternatives if you prefer:** the DNS TXT method if the domain is on Cloudflare, or the Google Analytics method once analytics is live.

## 5. Analytics

Two free options, both cookieless and therefore outside most consent-banner requirements:

**Cloudflare Web Analytics** — free, no sampling, no cookies. Add your site in the Cloudflare dashboard, copy the token into `CF_WEB_ANALYTICS_TOKEN`. The beacon is injected at build time and only when the token is present.

**Google Analytics 4** — richer, but sets cookies and generally needs a consent banner in the EU. Only add it if you will maintain the compliance side.

## 6. Google AdSense (apply only when ready)

Do not apply on day one. AdSense rejects sites with thin content, no traffic history, and missing policy pages. This site already has the policy pages; what it needs is time and articles.

Checklist before applying:
- [ ] 20+ substantial articles, all sourced
- [ ] Privacy policy mentioning cookies and third-party advertising (present)
- [ ] Affiliate disclosure (present)
- [ ] Editorial policy (present)
- [ ] Working contact page with a real address (replace the placeholder)
- [ ] Custom domain, HTTPS, no `pages.dev` in canonicals
- [ ] 4–8 weeks of Search Console data showing impressions
- [ ] Navigation that reaches every page in two clicks

Then: adsense.google.com → Add site → paste the AdSense snippet via the `ADSENSE_CLIENT` secret → request review.

## 7. Verify the deployment

```bash
curl -sI https://your-domain/ | head -5              # 200, content-type text/html
curl -s https://your-domain/sitemap.xml | head -20    # every article listed
curl -s https://your-domain/robots.txt                # Sitemap directive present
```

Then open the site and check: an article loads, the TOC jumps, search returns results, dark mode toggles, the layout holds at 375 px wide, and the footer shows the affiliate disclosure.
