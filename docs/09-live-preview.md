# Live preview (no account required)

**URL:** https://linux-officials-teams-triumph.trycloudflare.com

Served by a Cloudflare quick tunnel in front of a static server on `dist/`.
Verified returning 200 for the homepage, article index, individual articles,
`sitemap.xml`, `robots.txt` and `rss.xml`.

## What this is and is not

It is a real, public, HTTPS-served copy of the site. You can open it on any
device, share it, and check the design and content on a real screen.

It is **not** the production deployment:

- The URL is random and changes every time the tunnel restarts.
- It lives only as long as this sandbox does.
- Search Console verification cannot be completed against it, because the
  hostname will not persist.
- Canonical URLs still point at the intended production host
  (`honeandseason.pages.dev`), so this copy will not compete with the real
  site in search results.

Use it to review the site. Use Cloudflare Pages for the permanent home.

## Restart it

```bash
python3 -m http.server 8080 --directory dist --bind 127.0.0.1 &
npx --yes cloudflared tunnel --url http://127.0.0.1:8080 --no-autoupdate
```

The tunnel prints its URL to stdout after about 15 seconds.
