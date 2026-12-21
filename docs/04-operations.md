# Operations

## The editorial workflow, mapped to real commands

The policy requires seven steps before publication. Here is where each one actually happens.

| Step | What it means | Tool |
|---|---|---|
| 1. Research and original writing | Brief with real questions, then write | `pipeline/daily.py` writes the brief; you or the agent writes the article |
| 2. Fact verification and originality | Every number traced to a source | `sources:` frontmatter + `check_links.py` confirms the URLs resolve |
| 3. Editorial refinement | Rhythm, filler, plain phrasing | `pipeline/editorial.py` reports; `--apply` fixes wordy constructions |
| 4. Humanizer | External service if available and permitted | `pipeline/humanizer.py` (see below) |
| 5. Post-humanizer check | Meaning preserved, facts intact | `humanizer.py verify()` — automatic rejection on drift |
| 6. Final editorial review | Would a reader find this useful? | Human judgement. No tool replaces it |
| 7. Final SEO review | Structure, metadata, keywords | `seo_check.py` + `quality_gate.py` |

### Using the humanizer honestly

```bash
# Default: no provider, nothing claimed
python3 pipeline/humanizer.py content/posts/foo.md

# Local editorial pass (no external service)
python3 pipeline/humanizer.py content/posts/foo.md --apply

# External service, only after you have checked its terms allow automation
export HUMANIZER_PROVIDER=http
export HUMANIZER_URL=https://provider.example/api/rewrite
export HUMANIZER_API_KEY=...
export HUMANIZER_CONSENT=yes          # you confirm automated use is permitted
python3 pipeline/humanizer.py content/posts/foo.md
```

The adapter refuses to run without `HUMANIZER_CONSENT`, stops when it sees a CAPTCHA, login wall, payment requirement or rate limit, and records exactly what happened in the article's frontmatter:

```yaml
editorial:
  humanizer:
    provider: http
    status: blocked_by_service
    detail: 'HTTP 403: service requires access we will not bypass'
    at: '2026-12-21T10:14:03+00:00'
```

A status of `not_run` or `blocked_by_service` means the article was **not** humanised by a service. That is the correct record. Never edit it to say otherwise.

If the output loses a number, a link, a heading, or the primary keyword, `verify()` throws it away and records `rejected_meaning_drift`. This is the check that stops a "humanizer" from quietly deleting your facts.

## Daily run (automated)

`.github/workflows/daily.yml` runs at 06:00 UTC:

1. Writes up to 3 new research briefs from the calendar, each with live Google autosuggest questions.
2. Runs the SEO analyser and quality gate.
3. Publishes any scheduled post whose date has arrived **and** passes the gate.
4. Rebuilds and commits the result.
5. Writes `data/reports/<date>.md`.

What it will not do is write articles. That is deliberate: a script generating five articles a day from templates produces exactly the thin content this project's own editorial policy forbids.

To get the writing itself automated, create an OpenHands automation with this prompt and a daily cron:

> Read the next brief in `content/briefs/`. Research the topic using the cited sources, write the article to `content/posts/<slug>.md` following the frontmatter schema in README.md, then run `npm run all` and fix every failure until the quality gate passes. Do not mark anything published unless the gate passes. Do not claim testing you did not perform.

That combination — script for the mechanical parts, agent for the writing, gate for the standard — is the honest version of a content factory.

## Weekly (15 minutes)

```bash
npm run all                      # gate + links + tests
python3 pipeline/check_links.py  # external links over the network
npm run dashboard
```

Then:
- Read `data/seo_report.json` and fix anything below 85.
- Open Search Console: any pages "Discovered – currently not indexed"? Usually thin or duplicate pages.
- Check the gate for posts that dropped below threshold after an edit.

## Monthly (30 minutes)

- Re-verify external sources. Links rot; a citation to a dead page is worse than no citation.
- Update two articles with `updated:` set to today. Freshness is a real ranking factor for "how to" content.
- Check the calendar: is anything queued that now overlaps a published article? Merge or drop it.
- Review Search Console queries with impressions but poor CTR — those titles need rewriting, not new articles.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Build fails on a missing image | New post without generated images | `npm run images` |
| Gate blocks a good article | Threshold too strict for a short answer | Either deepen the article or lower `THRESHOLD` in `quality_gate.py` and CI |
| Internal links broken after renaming a slug | Old URL referenced in prose | `check_links.py` names the file and target; add a redirect in `public/_redirects` |
| Comments not appearing | Supabase secrets missing, or rows are `pending` | Check secrets; approve in the table editor |
| Search returns nothing | `search-index.json` missing | Rebuild; check `features.search` in `site/config.mjs` |
| Admin will not start | Port in use | `ADMIN_PORT=12010 npm run admin` |

## Access control

- The admin server binds to localhost and requires a token printed at start (or `ADMIN_TOKEN`). It is a local authoring tool; never expose it publicly.
- It writes only inside `content/posts`, validates slugs against `[a-z0-9-]`, and escapes all rendered content.
- Supabase anon key is public by design and can only insert pending comments.
- No secret is ever written into `content/`, `site/`, or `dist/`.
