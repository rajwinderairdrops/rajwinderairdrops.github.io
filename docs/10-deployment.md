# Deployment

**Live:** https://rajwinderairdrops.github.io
**Repo:** https://github.com/rajwinderairdrops/rajwinderairdrops.github.io (public)
**Private snapshot:** https://github.com/rajwinderairdrops/hone-and-season

## Why GitHub Pages and not Cloudflare

Cloudflare Pages was the plan. It needs either an API token or a dashboard click,
and neither was available from inside the sandbox: the Cloudflare dashboard is
behind a Turnstile bot check that blocks automated browsers, and Cloudflare has no
device-code flow (wrangler's OAuth callback is bound to localhost).

GitHub Pages was available with credentials already present. On the free plan
Pages requires a public repo, so the repo is public. The site content is public
either way; the cost is that the source is visible.

The repo is named `rajwinderairdrops.github.io` deliberately. Pages serves a repo
of that name at the domain root, so the site does not need base-path rewriting —
all internal links stay absolute (`/assets/…`, `/category/…`).

## How it builds

`.github/workflows/pages.yml` runs on every push to `main`:

1. `npm ci`
2. `node site/build.mjs` with `SITE_URL=https://rajwinderairdrops.github.io`
3. uploads `dist/` and deploys it to Pages

Image generation is skipped in CI. It needs Pillow, and all 94 images are
committed under `public/images/`.

Pages `build_type` is `workflow`. It was `legacy` at first, which made Jekyll
publish the repo root — the live site showed the README until that was corrected.

`.github/workflows/deploy.yml` (Cloudflare) is now `workflow_dispatch` only. It
used to run on every push and fail for lack of credentials.

## Verified live

- Homepage, article index, search, all 7 legal/utility pages: 200
- All 30 article URLs: 200
- Category and tag archives: 200
- `sitemap.xml` (46 URLs), `robots.txt`, `rss.xml`: 200
- `/assets/main.css`, `/assets/app.js`, favicon: 200
- Canonical URLs point at `https://rajwinderairdrops.github.io/…`

## Google Search Console

The verification tag is wired into the build. It emits nothing until the value is
set, so the site is safe to run without it.

1. <https://search.google.com/search-console> → **Add property → URL prefix** →
   `https://rajwinderairdrops.github.io/`
2. Choose **HTML tag** and copy the `content` value (it looks like `AbC123…`).
   That string is public by design — it is rendered into the page.
3. Set it and redeploy:

   ```bash
   export GSC_VERIFICATION=AbC123...
   node site/build.mjs && git commit -am "seo: add Search Console verification" && git push pages main
   ```

   Or add `GSC_VERIFICATION` as an environment variable in the repo's workflow.
4. Confirm the tag is live, then click **Verify**:

   ```bash
   curl -s https://rajwinderairdrops.github.io/ | grep -o 'google-site-verification" content="[^"]*"'
   ```

5. **Sitemaps →** submit `sitemap.xml`.

A `github.io` subdomain cannot use Domain verification, because you do not control
its DNS. URL-prefix with a meta tag is the supported method.

## Deploying a content change

```bash
python3 pipeline/make_images.py      # only if images changed
node site/build.mjs
python3 pipeline/quality_gate.py     # blocks on thin or unoptimised content
git commit -am "content: ..." && git push pages main
```

The push triggers the build. No manual step.

## Launch verification (live domain, after GSC verification)

Run against https://rajwinderairdrops.github.io after deployment:

| Check | Result |
|---|---|
| Every URL in `sitemap.xml` | 46/46 return 200 |
| Structured data | BlogPosting, FAQPage, BreadcrumbList, Organization, WebPage, ImageObject |
| Open Graph + Twitter cards | present on articles |
| H1 per page | exactly 1 |
| Featured image alt text | descriptive; decorative images correctly empty |
| Search Console | ownership verified by the site owner |
| Canonical URLs | point at the production host |

## Still open

- Humanizer pass: none of the 30 articles has been through an external humanizer.
  Every free service blocks automation. See `docs/08-humanizer-status.md`.
- Monetization: AdSense requires the site to be live and indexed for a while
  before an application is realistic. No `ads.txt` exists yet because there is no
  publisher ID to put in it, and inventing one would be worse than having none.
- Daily publishing: `pipeline/daily.py` exists but needs an AI provider key to
  write drafts. Without one it can research and queue topics but not write.
