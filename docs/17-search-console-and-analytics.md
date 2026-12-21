# Search Console and analytics — what to click, in order

Everything on the site side is already built and waiting for three values that
only you can create, because they live inside your Google and Cloudflare
accounts. Nothing here costs money.

## The one command that matters

```bash
./pipeline/setup_search.sh gsc <token-from-search-console>
./pipeline/setup_search.sh ga4 G-XXXXXXXXXX
./pipeline/setup_search.sh cf <cloudflare-beacon-token>
```

The script validates the format, stores the value as a repository variable,
starts a redeploy, and prints the exact `curl` commands that prove it landed.
Pass `off` to remove a value.

## 1. Search Console (the important one)

1. Open <https://search.google.com/search-console> and add a property.
   Choose **URL prefix**, not Domain — Domain verification needs DNS access you
   do not have on `github.io`.
2. Enter `https://rajwinderairdrops.github.io/` exactly, with the trailing slash.
3. Choose the **HTML tag** verification method. Copy only the `content` value
   from the tag it shows, which looks like `abcDEF123...`.
4. Run `./pipeline/setup_search.sh gsc abcDEF123...`
5. Wait for the Pages redeploy (about two minutes), then confirm:

   ```bash
   curl -s https://rajwinderairdrops.github.io/ | grep google-site-verification
   ```

6. Click **Verify** in Search Console.
7. Open **Sitemaps**, enter `sitemap.xml`, submit. It is already live at
   `https://rajwinderairdrops.github.io/sitemap.xml`.

Google's sitemap ping endpoint was removed in 2023, so there is no way to submit
a sitemap programmatically. The GSC interface is the only route.

### What to do in the first two weeks

- **URL Inspection** on the six category pages and your five best articles, one
  or two a day, then **Request indexing**. Do not blast all 81 at once.
- Watch **Pages > Not indexed** rather than the indexed count. "Discovered -
  currently not indexed" is normal for a new site and usually resolves itself.
- A brand new `github.io` subdomain has no history. Expect 6-12 weeks before
  impressions become meaningful. Anything faster is luck.

## 2. Analytics: pick one, not both

**Cloudflare Web Analytics** is the recommendation. It is free, cookieless, and
does not need a consent banner, which keeps the site simple and honest. Get the
token from Cloudflare dashboard > Analytics > Web Analytics > Add a site.

**GA4** is available if you want event-level data, but it sets cookies and
therefore needs a consent banner, which does not exist on the site yet. Turning
GA4 on without one would be a privacy problem, not a feature.

```bash
./pipeline/setup_search.sh cf  <token>
./pipeline/setup_search.sh ga4 G-XXXXXXXXXX
```

The build only injects a tag when the value is present, so leaving one unset
means no script and no cookie.

## 3. What is already working without any of this

- **IndexNow** submits all 97 URLs to Bing and Yandex after every deploy
  (`pipeline/indexnow.py`, run by `ship.py`). Confirmed 200 on the last ship.
- `robots.txt` and `sitemap.xml` are generated on every build and are live.
- Canonicals, Open Graph, Article/FAQ structured data and breadcrumbs are on
  every page.

So Bing already knows about the site. Search Console is what tells Google.

## 4. Verifying the numbers later

Once data exists, `pipeline/dashboard.py` reads it into `data/dashboard.json`.
Until a property exists there is nothing to read, and no traffic figure on this
project should be treated as real. IndexNow submissions are not visitors.
