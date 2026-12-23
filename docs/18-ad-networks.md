# Ad networks: Adsterra and Monetag now, AdSense later

Three networks are wired into the build. Only the ones with a real id render; a network with an
empty id ships no markup at all, so there are no dead boxes and no broken scripts on the live site
while you wait for an id.

## Where the ids go

One file: `data/ads.json`. These ids are public — every visitor can read them in the page source —
so they are committed instead of hidden in CI secrets. Environment variables override the file if
you ever need to test a different unit.

## Adsterra

1. Log in at adsterra.com → **Websites** → **Add website**. Use `rajwinderairdrops.github.io`.
   Verification is a meta tag or a file; tell me which one it asks for and I will add it.
2. Once the site is approved → **Ad units** → **Create ad unit** → format **Banner** → size
   **300x250** → copy the code.
3. The code looks like this:

   ```html
   <script type="text/javascript">
     atOptions = {'key':'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6','format':'iframe','height':250,'width':300,'params':{}};
   </script>
   <script type="text/javascript" src="//www.highperformanceformat.com/a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6/invoke.js"></script>
   ```

   The `key` is the long string. Paste it into `data/ads.json`:

   ```json
   "adsterra": { "bannerKey": "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6", "width": 300, "height": 250,
                 "slots": ["articleTop", "listing"], "publisher": "1234567" }
   ```

   `publisher` is the numeric id at the top of the Adsterra dashboard. It produces the
   `ads.txt` line `adsterra.com, <id>, DIRECT`, which some advertisers check.

## Monetag

1. Log in at monetag.com → **Add website** → `rajwinderairdrops.github.io`.
2. **Create zone** → choose **In-Page Push** (the least intrusive format they offer) → size
   **Auto** → copy the zone id, a 6–7 digit number.
3. Paste it in:

   ```json
   "monetag": { "zone": "1234567", "slots": ["articleEnd"], "publisher": "" }
   ```

## What renders where

| Page type | Adsterra | Monetag | AdSense (later) |
|---|---|---|---|
| Article | top, after the table of contents | end, before the FAQ | top / mid / end |
| Home | after the latest articles | — | listing |
| Category, tag, articles index | after the first row of cards | — | listing |

Each network mounts **once per page**. Both vendors ship a script that claims a global name; a
second copy on the same page either does nothing or throws, which is why the slot lists are
intersected rather than stacked.

## Formats deliberately not used

Adsterra and Monetag both push **popunder**, **onclick**, and **direct link** formats because they
pay more. They stay off, and that is a decision, not an oversight:

- Popunders on a 111-page site is the fastest way to turn a Google-approved domain into a
  "deceptive site" flag, and the traffic that leaves never comes back.
- AdSense reviews the whole page for "better ads standards". A popunder on the same domain is a
  common rejection reason, and approval is worth far more than the popunder.
- The site's articles are the asset. Burning them for a few cents of popunder revenue trades a
  saleable asset for pocket change.

If you want the higher-paying formats anyway, say so and I will add them behind a config flag —
but the recommendation is banners only.

## After AdSense

Once AdSense approves, add `adsense.client` and the slot ids. AdSense then fills every slot on its
own and `ads.txt` gains the `google.com, pub-…, DIRECT, f08c47fec0942fa0` line. Keep Adsterra on
the two slots AdSense does not use, or drop it if AdSense alone outearns it — measure both for
30 days before deciding.

## Checking it works

```bash
# what the build produced
grep -c 'class="ad ' dist/index.html
cat dist/ads.txt

# after deploy, in the browser console on a live article
# (counts the ad iframes Adsterra injected)
document.querySelectorAll('iframe[src*="highperformanceformat"]').length
```

Adsterra pays per impression for banners, so revenue appears in their dashboard within a day of
the first real visits. Low traffic means low revenue: with 14 impressions a day from search, the
ad money will be cents, not dollars. The lever is traffic, and that is what the next articles and
the Search Console loop are for.
