# Hone & Season

A source-backed publication about kitchen knives and cookware — cast iron, carbon steel, stainless, and the edges that cut with them.

This repository contains four things:

| Part | What it is |
|---|---|
| `site/` | A static site generator (Node, 2 dependencies) producing a complete SEO-ready publication |
| `content/` | Markdown articles and pages with structured frontmatter |
| `pipeline/` | The content factory: research, SEO analysis, publication gate, editorial refinement, humanizer adapter, link checking, publishing, dashboard, admin CMS |
| `data/` | Editorial calendar, niche research, generated reports |

It runs on free infrastructure: Cloudflare Pages for hosting, GitHub for source and automation, Supabase (optional) for comments and newsletter.

**Live URL (after you deploy):** `https://hone-and-season.pages.dev`
**Admin:** `npm run admin` → `http://localhost:12000`

---

## Quickstart

```bash
npm ci
python3 -m pip install -r requirements.txt   # only needed for images/analysis
npm run build                                # -> dist/
npm run dev                                  # build + serve on :12000
npm test                                     # 2,200+ structural/SEO checks
```

## The one command that checks everything

```bash
npm run all
```

Runs: regenerate images → build → SEO analysis → publication gate → internal link check → dashboard data → tests.

## Writing an article

1. Pick the next topic from `data/calendar.json` (or read the generated brief in `content/briefs/`).
2. Create `content/posts/<slug>.md` with the frontmatter below.
3. Write it. Answer the question in the first 60 words, then explain the mechanism.
4. Run `npm run all`. Fix anything the gate flags.
5. Set `status: published` and a `published` date, or `status: scheduled` with a future date.

```yaml
---
title: "How to Season a Carbon Steel Pan (Oven and Stovetop Methods)"
seo_title: "How to Season a Carbon Steel Pan: Oven and Stovetop"   # <= 65 chars
description: "A step-by-step seasoning method for carbon steel, why thin coats beat thick ones, and the four mistakes that make pans sticky."
slug: "how-to-season-a-carbon-steel-pan"
primary_keyword: "how to season carbon steel pan"
category: "carbon-steel"          # must match a slug in site/config.mjs
tags: ["seasoning", "carbon steel", "pan care"]
author: "editorial-team"
published: 2026-12-19
updated: 2026-12-21
status: "published"               # published | scheduled | draft
featured: false
affiliate: false
image_alt: "A carbon steel pan being wiped with a thin film of oil"
sources:
  - title: "Seasoning (cookware) — Wikipedia"
    url: "https://en.wikipedia.org/wiki/Seasoning_(cookware)"
faq:
  - q: "How many rounds of seasoning does a new pan need?"
    a: "Three to four thin oven rounds is enough to start cooking."
---
```

Images are generated from the title and category — `npm run images` — so you never need to source a photo. OG images (with the title) are written separately to `public/images/og/`.

## What the site includes

Responsive design with light/dark mode · homepage with featured/latest/popular · categories and tags · client-side search · table of contents · reading time · author pages · published and updated dates · breadcrumbs · related articles · automatic internal linking · generated featured images with `srcset` · social sharing · comments with moderation (Supabase) · newsletter hook · About/Contact/Privacy/Terms/Editorial Policy/Affiliate Disclosure · RSS · XML sitemap · robots.txt · canonical URLs · Open Graph and Twitter cards · JSON-LD (BlogPosting, BreadcrumbList, FAQPage, WebSite, Organization) · security headers · print styles · reduced-motion support.

## Commands

| Command | Does |
|---|---|
| `npm run build` | Build `dist/` |
| `npm run dev` | Build and serve locally on :12000 |
| `npm run admin` | Local CMS + dashboard on :12000 |
| `npm run images` | Regenerate featured and OG images |
| `npm run check:seo` | Score every post, write `data/seo_report.json` |
| `npm run check:gate` | Block anything below the quality threshold |
| `npm run check:links` | Internal (fail) and external (warn) link check |
| `npm run dashboard` | Refresh `data/dashboard.json` |
| `npm run daily` | Daily run: briefs, checks, publish due, build, report |
| `npm run publish` | Promote scheduled posts whose date has arrived |
| `npm test` | Build + structural test suite |

## Documentation

- [Feasibility audit](docs/00-feasibility-audit.md) — environment, free-tier limits, what was and was not possible
- [Niche research](docs/01-niche-research.md) — 50 candidates scored, why this one won
- [Architecture](docs/02-architecture.md) — decisions, data model, pipeline
- [Deployment](docs/03-deployment.md) — exact steps for GitHub, Cloudflare, Supabase, Search Console, AdSense
- [Operations](docs/04-operations.md) — the daily/weekly/monthly runbook and the editorial workflow
- [Monetisation](docs/05-monetization.md) — what is ready, what is realistic
- [Handover](docs/06-handover.md) — status, blockers, what needs your accounts

## Honest status

The site builds, the tests pass, and the pipeline works. What is **not** done: nothing is deployed, because that needs your Cloudflare account; Search Console and analytics show no data because they are not connected; and 29 of the 40 planned articles are still queued with research briefs written, not published. Details in the [handover](docs/06-handover.md).
