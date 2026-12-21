# Launch runbook

Three steps need your accounts. Everything else is built and tested.

Current state: **30 articles published in the build, quality gate passing, 4,681 tests green.**
Nothing is deployed yet because no Cloudflare token exists in this environment, and the
GitHub token cannot create repositories (403 `Resource not accessible by integration`).

---

## 1. GitHub repository

The token here can read your repos but not create one. Create the repo yourself, then
push. Two commands.

**Create it:** <https://github.com/new> → name `hone-and-season` → Private → **do not**
initialise with a README.

**Then push:**

```bash
cd /workspace/project
git remote add origin https://github.com/rajwinderairdrops/hone-and-season.git
git branch -M main
git push -u origin main
```

If it asks for a password, use your token as the password, or run:

```bash
git remote set-url origin https://${GITHUB_TOKEN}@github.com/rajwinderairdrops/hone-and-season.git
git push -u origin main
```

**What you get:** version control, a backup off this machine, and the option of
Cloudflare's Git integration so every push redeploys automatically.

---

## 2. Cloudflare Pages

Free, no card, unlimited bandwidth, and a `*.pages.dev` subdomain.

### Option A — dashboard, connected to GitHub (recommended)

Every push to `main` then redeploys automatically.

1. Go to <https://dash.cloudflare.com/?to=/:account/workers-and-pages> and sign in.
2. **Create application → Pages → Connect to Git**.
3. Authorise Cloudflare for GitHub and pick `hone-and-season`.
4. Build settings:
   - **Framework preset:** None
   - **Build command:** `node site/build.mjs && python3 pipeline/make_images.py`
   - **Build output directory:** `dist`
   - **Environment variable:** `NODE_VERSION` = `22`
5. **Save and Deploy.**

First build takes about a minute. Your URL will be
`https://hone-and-season.pages.dev`.

### Option B — one command from here

```bash
# Create the token at https://dash.cloudflare.com/profile/api-tokens
# Template: "Edit Cloudflare Workers", or a custom token with
# Account → Cloudflare Pages → Edit
export CLOUDFLARE_API_TOKEN=...
./scripts/deploy.sh hone-and-season
```

The script builds, refuses to deploy if the quality gate fails, then uploads.

### After the first deploy

- **HTTPS** is automatic and forced. Nothing to configure.
- **Security headers** are in `public/_headers` and apply automatically on Pages.
- **Caching**: static assets are cached at the edge; HTML revalidates.

---

## 3. Google Search Console

A `pages.dev` subdomain supports **URL-prefix** verification only, not Domain
verification — Domain properties need DNS control, which a subdomain you do not own
does not give you. Use the meta tag method.

### Steps

1. Open <https://search.google.com/search-console> and sign in with your Google account.
2. **Add property → URL prefix** → enter your full URL, e.g.
   `https://hone-and-season.pages.dev/` (include the trailing slash).
3. Choose **HTML tag** verification. Google shows something like:

   ```html
   <meta name="google-site-verification" content="AbC123..." />
   ```

4. Copy **only the content value** (`AbC123...`).
5. Set it and redeploy:

   ```bash
   export GSC_VERIFICATION=AbC123...
   node site/build.mjs
   ./scripts/deploy.sh hone-and-season
   ```

   If you use the dashboard Git integration, add `GSC_VERIFICATION` as an environment
   variable in **Settings → Environment variables** and redeploy instead.

6. Confirm the tag is live before clicking Verify:

   ```bash
   curl -s https://hone-and-season.pages.dev/ | grep -o 'google-site-verification" content="[^"]*"'
   ```

7. Back in Search Console, click **Verify**.

### Submit the sitemap

1. In Search Console, open **Sitemaps**.
2. Enter `sitemap.xml` and submit.
3. Status should move from "Couldn't fetch" to "Success" within a day or two.

The sitemap is generated at build time from `SITE_URL`. Set it so the URLs are correct:

```bash
export SITE_URL=https://hone-and-season.pages.dev
```

### What to expect, honestly

- Indexing takes days to weeks. A new site with 30 pages will not be fully indexed in 24 hours.
- `robots.txt` allows everything except `/admin/`, and points at the sitemap.
- Do not expect rankings for competitive terms quickly. The realistic early wins are long-tail queries where these articles answer a specific question better than the current results.

---

## 4. Supabase (optional)

The site is static. Supabase is **not required** for it to work, and nothing will break
if you skip this.

It becomes useful if you want: comments, a newsletter subscriber table, or a hosted
version of the admin instead of a local one. `supabase/schema.sql` is ready for that.

To connect later:

1. <https://supabase.com/dashboard> → New project (free tier).
2. SQL Editor → paste `supabase/schema.sql` → Run.
3. Copy the project URL and anon key into `.env` (never into the repo).

Until then, leave it unset. The build does not read it.

---

## 5. Admin dashboard

A static host cannot run Node, so the admin is a local authoring tool. This is
deliberate: it means no admin credentials exist on the public internet.

```bash
ADMIN_TOKEN="choose-a-long-passphrase" node pipeline/admin.mjs
# open http://localhost:12000
```

Sign in with that token. It is stored in an HttpOnly, SameSite=Strict cookie for 24 hours.

| Page | What it does |
|---|---|
| `/` | Dashboard: post counts, SEO score, gate status |
| `/posts` | All posts with status |
| `/new`, `/edit?slug=` | Create and edit, with live preview |
| `/media` | Media library |
| `/taxonomy` | Categories and tags with counts |
| `/settings` | Site name, tagline, colours, fonts, nav |
| `/export` | Download a full backup (content, data, images, config) |

Publishing flow: edit → save → **Build** → **Publish**. If you deployed with the Git
integration, committing and pushing does the same thing.

`/settings` writes `site/theme.json`, which the build merges over `site/config.mjs`.
Leave a field blank to fall back to the default.

---

## 6. Backup and restore

**Download a backup:** `/export` in the admin, or:

```bash
tar -czf backup.tar.gz content data site/config.mjs site/theme.json public/images
```

**Restore:**

```bash
tar -xzf backup.tar.gz
node site/build.mjs
```

Content is plain Markdown in `content/posts/`, so it is readable without this software
and portable to any other system.

---

## 7. The humanizer step

Every legitimate free humanizer blocks automation with a CAPTCHA, a login or a paywall.
I verified this rather than assumed it:

| Service | Free tier | Blocker |
|---|---|---|
| humanizeai.pro | Yes | "Complete the Captcha" — reCAPTCHA on every run |
| StealthWriter | 10 runs/day, 1,000 words | Account required |
| QuillBot | Limited paraphrase | Humanizer is Premium ($8.33/mo) |
| Undetectable AI | Trial only | Paid plans, API on higher tier |

Automating any of them would mean bypassing a CAPTCHA or breaking terms, which I will
not do. So the workflow is semi-automatic: the queue does everything except the paste.

```bash
python3 pipeline/humanizer.py queue          # writes 30 paste-ready files
```

Then, per article:

1. Open your chosen service and sign in.
2. Paste `data/humanizer_queue/<slug>.input.txt`.
3. Complete the CAPTCHA yourself.
4. Save the output to `data/humanizer_queue/results/<slug>.txt`.
5. Import it:

```bash
python3 pipeline/humanizer.py import <slug> data/humanizer_queue/results/<slug>.txt \
  --service "Name of service"
```

The import runs a meaning-preservation check: if the output drops a number, a link, a
heading or the primary keyword, or loses more than 40% of the words, it is **rejected**
and the article is left untouched. Nothing is marked as humanised unless it passed.

If you would rather use a service with an API you are entitled to use, give me the
endpoint and a key and I will wire it in — `pipeline/humanizer.py` already supports
`HUMANIZER_PROVIDER=http` with consent gating.

---

## Order of operations

1. Create the GitHub repo and push. (5 minutes)
2. Deploy to Cloudflare Pages. (5 minutes)
3. Set `SITE_URL` and redeploy so sitemap URLs are correct.
4. Add the GSC verification tag, redeploy, verify, submit the sitemap.
5. Run the humanizer queue at your own pace; articles improve in place.
6. Apply for AdSense once the site has been live and indexed for a few weeks — not before.
