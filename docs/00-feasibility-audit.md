# Feasibility audit

Date: 2026-12-21. This was the first thing done, before any building, as instructed.

## 1. Environment

| Item | Finding |
|---|---|
| Workspace | Empty git repository at `/workspace/project`, no commits, no remote |
| Node | v24.22.3, npm 12.2.2 |
| Python | 3.13.15 |
| GitHub CLI | Authenticated as `rajwinderairdrops` (2 public repos, no org) |
| Network | Available: npm registry, PyPI, Google autosuggest, Wikipedia APIs all reachable |
| Resources | 4 vCPU, 15 GB RAM, 25 GB disk |

## 2. Credentials actually available

| Service | Status | Consequence |
|---|---|---|
| GitHub (`GITHUB_TOKEN`) | Present, works | Code can live in your account |
| Cloudflare | **Not available** | Site cannot be deployed by me. Config is written and ready |
| Supabase | **Not available** | Comments/newsletter cannot be provisioned. Schema is written and ready |
| Google Search Console / Analytics | **Not available** | No verification, no data. Meta tag support is built in |
| AdSense | **Not available** | Not applicable yet; layout and disclosures are ready |
| Tavily (research API) | Quota exhausted | Replaced with free, no-key research sources |

**What this means:** I can build and verify everything that runs locally, and prepare everything that needs your accounts. I cannot honestly claim a deployment, indexing, or traffic that has not happened.

## 3. Free-tier limits verified from the providers' own pages

**Cloudflare Pages** (developers.cloudflare.com/pages/platform/limits, fetched 2026-12-21):
- 500 builds/month on Free, 1 concurrent build, 20-minute build timeout
- Unlimited static requests and bandwidth (this is the reason to choose Pages over a Node host)
- 100 custom domains per project; deployments retained 30 days (100 most recent always kept)

**Supabase Free** (supabase.com/pricing, fetched 2026-12-21):
- 2 active projects, 500 MB database, 5 GB egress, 1 GB file storage
- 50,000 monthly active users
- **Projects pause after 1 week of inactivity** — relevant: a comment backend that nobody visits will sleep. Acceptable for a comments feature; documented in the schema.

**Conclusion:** the architecture fits comfortably inside free limits. 500 builds/month is far more than a daily publish plus code pushes needs. The build takes about a second, so the 20-minute limit is irrelevant.

## 4. Decisions that followed from the audit

**Static site, not WordPress.** A real WordPress install needs PHP hosting and MySQL. Free options exist but are either slow, ad-injected, or suspended for inactivity. Building a custom static generator gives: sub-second builds, zero hosting cost, no plugin vulnerabilities, full control of markup, and no false claim of being WordPress. The trade-off — no server-side admin — is handled with a local CMS.

**Own the generator, keep dependencies tiny.** Two dependencies (`marked`, `js-yaml`) instead of a framework. Fewer upgrade paths to break, and the entire output is auditable.

**Images generated, not stock.** No budget for photography, and mislabelled stock photos are a trust problem. Branded geometric images are generated from the title and category with Pillow, with a separate titled variant for Open Graph.

**Research without a paid keyword API.** The scoring model uses Google autosuggest breadth, question ratio, commercial ratio, and Wikipedia pageviews. Competition is expert-estimated and labelled as such rather than invented. See the niche report for the limitation this creates.

**No fake autonomy.** The daily script prepares briefs, enforces quality, publishes scheduled work and reports. It does not fabricate five articles a day from templates. Writing is done by the agent/automation reading a brief, which is the only way to keep quality where this project's own editorial policy puts it.

## 5. Risks identified before building

| Risk | Mitigation in this build |
|---|---|
| Google penalising AI-assisted content | Editorial policy, source citations, quality gate, no mass near-duplicates, 11 deep articles rather than 40 thin ones |
| Affiliate site with no real testing | Policy bans "we tested" claims; buying guides are spec-based and say so |
| Free tier changes | Documented limits; the site is static so migrating hosts is a `dist/` upload |
| Supabase pausing | Comments degrade gracefully to an email address |
| Single point of failure in me | Everything is in your repo, documented, with no proprietary service in the path |

## 6. What was not possible

- Creating the GitHub repository under your account from a fresh session without your explicit go-ahead — **done at the end of this build, with your instruction to use your accounts**.
- Deploying to Cloudflare, provisioning Supabase, verifying Search Console, applying for AdSense — all require interactive authentication or payment/identity steps that must be yours.
- Running paid keyword tools, so absolute search volumes and CPC are absent by design.
- Physically testing cookware, so no first-hand test claims appear anywhere.
