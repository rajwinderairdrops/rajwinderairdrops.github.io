# Architecture

## Shape

```
content/posts/*.md ──┐
content/pages/*.md ──┤
data/calendar.json ──┤
                     ├─> site/build.mjs ─> dist/ ─> Cloudflare Pages
site/config.mjs ─────┤                              │
public/  (assets) ───┘                              └─> Supabase (comments, newsletter)
```

There is no server at request time. Everything is resolved at build time, which is why hosting is free and why the site cannot be knocked over by traffic.

## Modules

| File | Responsibility |
|---|---|
| `site/config.mjs` | Site metadata, navigation, categories, feature flags, comments/newsletter config |
| `site/build.mjs` | Orchestrator: reads content, renders every route, writes sitemap/RSS/search index |
| `site/lib/frontmatter.mjs` | YAML frontmatter parsing with defaults |
| `site/lib/content.mjs` | Loads posts/pages, normalises fields, computes reading time, related posts |
| `site/lib/markdown.mjs` | `marked` render + heading IDs + automatic internal linking |
| `site/lib/templates.mjs` | Layout, nav, footer, cards, TOC, JSON-LD, meta tags |

## Routes generated

```
/                         homepage (featured, latest, popular, by category)
/articles/                all articles, paginated
/<slug>/                  article
/category/<slug>/         category archive
/tag/<slug>/              tag archive
/authors/<slug>/          author archive
/page/<n>/                pagination
/search/                  search UI (noindex)
/start-here/ /about/ /contact/ /privacy/ /terms/ /editorial-policy/ /affiliate-disclosure/
/404.html /rss.xml /sitemap.xml /robots.txt /search-index.json /_headers /_redirects
```

## Key decisions

**Canonical URLs are absolute and derived from one `SITE_URL`.** Every page, sitemap entry, RSS link and JSON-LD `@id` comes from `config.siteUrl`. Change it in one place, rebuild, and the whole site is consistent. This is the single most common source of SEO damage when a site moves.

**Internal linking happens at build time.** `markdown.mjs` scans body text for the titles of other published posts and links the first unlinked occurrence, with a per-article cap. It skips text inside existing links and headings, so it cannot produce nested anchors. Result: 48 internal links across 11 articles without a single hand-written cross-reference being mandatory.

**Images are generated, and the in-page image is not the OG image.** Article pages show art-only composition (the H1 already says the title). Social cards get the titled version. Duplicating the headline in both places is a design smell and a common template mistake.

**The quality gate is a build-time dependency, not advice.** `pipeline/quality_gate.py` exits non-zero, and CI runs it. A post below 75 cannot reach `main` without someone deliberately editing the gate.

**Comments are progressive enhancement.** With no Supabase credentials the article page shows an email fallback and no broken form. With credentials, the form appears and writes to a table that the anon key can only insert `pending` rows into.

## Data model

### Content frontmatter

`title`, `seo_title`, `description`, `slug`, `primary_keyword`, `category`, `tags[]`, `author`, `published`, `updated`, `status`, `featured`, `affiliate`, `image`, `image_alt`, `sources[{title,url}]`, `faq[{q,a}]`, `editorial.humanizer{provider,status,detail,at}`.

### `data/calendar.json`

40 planned articles: `id`, `slug`, `title`, `category`, `cluster`, `primary_keyword`, `intent`, `priority`, `status` (`queued`/`published`). Each maps to exactly one search intent, which is how cannibalisation is avoided structurally rather than by review.

### Supabase

- `comments(id, post_slug, author_name, body, status, ip_hash, created_at)` — RLS: anon reads `approved` only, inserts `pending` only, cannot update or delete. Trigger rejects more than 5 submissions per IP hash per 10 minutes.
- `newsletter_subscribers(id, email, source, created_at)` — insert-only for anon, no read policy.
- `comments_pending` view for moderation.

## The content pipeline

```
calendar ──> daily.py ──> brief (autosuggest questions + source checklist + link targets)
                              │
                              ▼
                        article draft  (written by agent/human)
                              │
              ┌───────────────┼────────────────┐
              ▼               ▼                ▼
        editorial.py     humanizer.py     seo_check.py
        (filler, rhythm) (local/external) (structure, keywords)
              └───────────────┼────────────────┘
                              ▼
                       quality_gate.py  ── fail ──> back to draft
                              │ pass
                              ▼
                        publish.py ──> build ──> Cloudflare Pages
```

## Failure modes and what happens

| Failure | Behaviour |
|---|---|
| External humanizer unavailable | Status recorded as `blocked_by_service`/`failed`; article proceeds through the local pass; nothing is claimed as humanised |
| Humanizer output loses facts | `verify()` rejects it, keeps the original, records `rejected_meaning_drift` |
| Post scores below threshold | Gate exits non-zero; `publish.py` skips it and reports why |
| Broken internal link | `check_links.py` exits non-zero; CI fails |
| Supabase down | Comment form hidden (config absent) or fails silently with the email fallback shown |
| Build breaks | Deploy workflow never runs, so the live site keeps the last good build |
