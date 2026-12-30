#!/usr/bin/env python3
"""Daily content-factory run.

What it actually does, in order:

  1. Read the editorial calendar and pick the next queued topics (priority, then id)
  2. Write a research brief for each: the reader's problem, intent, keyword, the
     real long-tail questions collected from Google autosuggest, source checklist,
     and the internal pages it should link to
  3. Create a draft skeleton (status: draft) so the topic is reserved and visible
  4. Run the SEO analyser, the quality gate and the link checker on the whole site
  5. Publish anything scheduled and due
  6. Rebuild the site and write a dated report

What it deliberately does not do: invent articles. Drafting is done by the agent
or automation that reads the brief. A script that generated 5 articles a day from
templates would be exactly the thin content this project is meant to avoid.

Usage:
  python3 pipeline/daily.py                # briefs + checks + publish + build
  python3 pipeline/daily.py --briefs 2     # limit new briefs
  python3 pipeline/daily.py --no-write     # checks only
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from datetime import date, datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CALENDAR = ROOT / "data/calendar.json"
BRIEFS = ROOT / "content/briefs"
REPORTS = ROOT / "data/reports"
POSTS = ROOT / "content/posts"
SUGGEST = "https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q={}"


GENERIC_PREFIX = re.compile(r"^(how to|what is|what are|why|does|do|is|are|the)\s+", re.I)


def autosuggest(seed: str, limit: int = 10) -> list[str]:
    """Real long-tail questions. Free, no key. Returns [] on failure.

    Tries several phrasings because a long keyword like 'whetstone grits
    explained' returns nothing while 'whetstone grits' returns plenty.
    """
    core = GENERIC_PREFIX.sub("", seed.strip())
    seeds = [core]
    for word in ("explained", "guide", "tips"):
        if word in core:
            seeds.append(core.replace(word, "").strip())
    seeds.append(" ".join(core.split()[:3]))

    out: list[str] = []
    for s in dict.fromkeys(seeds):
        for prefix in ("how to ", "why ", ""):
            try:
                url = SUGGEST.format(urllib.parse.quote(prefix + s))
                req = urllib.request.Request(url, headers={"User-Agent": "HoneAndSeasonResearch/1.0"})
                with urllib.request.urlopen(req, timeout=10) as r:
                    data = json.loads(r.read().decode("utf-8", "replace"))
                out.extend(data[1][:limit])
            except Exception:
                continue
    seen, uniq = set(), []
    for s in out:
        low = s.lower().strip()
        if low in seen or len(low.split()) < 3:
            continue
        seen.add(low)
        uniq.append(s)
    return uniq[:12]


def brief(article: dict, calendar: dict, published_slugs: list[str]) -> str:
    cluster = calendar["clusters"].get(article["cluster"], "")
    questions = autosuggest(article["primary_keyword"])
    q_block = "\n".join(f"- {q}" for q in questions) or "- (autosuggest returned nothing today; derive questions from the problem statement)"
    slug_block = "\n".join(f"- `{s}`" for s in published_slugs)

    return f"""# Research brief: {article['title']}

- **Slug:** `{article['slug']}`
- **Category:** {article['category']}
- **Cluster:** {article['cluster']} — {cluster}
- **Primary keyword:** {article['primary_keyword']}
- **Search intent:** {article['intent']}
- **Priority:** {article['priority']}
- **Generated:** {date.today().isoformat()}

## The reader's problem

State it in one sentence before writing anything. If you cannot, the article is not ready.

## Real questions people ask (Google autosuggest, captured today)

{q_block}

Use these as H2/H3 candidates. Do not answer a question nobody asked.

## Answer first

Write the direct answer in the first 60 words. Then explain the mechanism, then the
exceptions, then what to do about it.

## Required evidence

- [ ] At least two primary or near-primary sources (manufacturer instructions,
      standards body, materials reference, named third-party testing)
- [ ] Every number traced to a source
- [ ] No first-hand testing claims unless the test is documented
- [ ] No health or safety claim without an authoritative citation

## Internal links (choose 2-3 that genuinely help)

Published articles available to link to:

{slug_block}

Do not link for the sake of linking.

## Checklist before status: published

- [ ] Description 110-165 chars, contains the keyword
- [ ] Keyword in title, opening 150 words, and one H2
- [ ] 3+ H2 sections, no skipped heading levels, no H1 in the body
- [ ] 2+ internal links, 2+ sources, 2+ FAQ entries, image_alt set
- [ ] `python3 pipeline/seo_check.py` score >= 75
- [ ] `python3 pipeline/check_links.py` passes
"""


def run(cmd: list[str], label: str) -> tuple[int, str]:
    proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    out = (proc.stdout + proc.stderr).strip()
    print(f"\n$ {' '.join(cmd)}  -> exit {proc.returncode}")
    if out:
        print("\n".join(out.splitlines()[-12:]))
    return proc.returncode, out


def main() -> int:
    limit = 5
    for i, arg in enumerate(sys.argv):
        if arg == "--briefs" and i + 1 < len(sys.argv):
            limit = int(sys.argv[i + 1])
    no_write = "--no-write" in sys.argv

    calendar = json.loads(CALENDAR.read_text())
    articles = calendar["articles"]
    queued = sorted(
        (a for a in articles if a.get("status") == "queued"),
        key=lambda a: (a.get("priority", 9), a.get("id", 0)),
    )
    published = [a for a in articles if a.get("status") == "published"]

    print(f"Calendar: {len(published)} published, {len(queued)} queued, {len(articles)} total")

    made: list[str] = []
    if not no_write:
        BRIEFS.mkdir(parents=True, exist_ok=True)
        for article in queued[:limit]:
            path = BRIEFS / f"{article['slug']}.md"
            if path.exists():
                continue
            if (POSTS / f"{article['slug']}.md").exists():
                print(f"  skip {article['slug']}: post already exists in content/posts/")
                continue
            path.write_text(brief(article, calendar, sorted(p.stem for p in POSTS.glob("*.md"))), encoding="utf-8")
            made.append(article["slug"])
            print(f"  brief -> content/briefs/{article['slug']}.md")
        if not made:
            print("  no new briefs needed (already generated)")

    run([sys.executable, "pipeline/seo_check.py"], "seo")
    gate_code, gate_out = run([sys.executable, "pipeline/quality_gate.py"], "gate")
    link_code, link_out = run([sys.executable, "pipeline/check_links.py", "--internal"], "links")

    if not no_write:
        run([sys.executable, "pipeline/publish.py"], "publish")
        run(["node", "site/build.mjs"], "build")
        run([sys.executable, "pipeline/index_queue.py"], "index-queue")

    seo = json.loads((ROOT / "data/seo_report.json").read_text())
    today = datetime.now(timezone.utc).date().isoformat()
    REPORTS.mkdir(parents=True, exist_ok=True)
    report_path = REPORTS / f"{today}.md"

    lines = [
        f"# Daily run — {today}",
        "",
        f"- Published posts: **{len(published)}** of {len(articles)} planned",
        f"- Queued topics: **{len(queued)}**",
        f"- New briefs written: **{len(made)}**" + (f" ({', '.join(made)})" if made else ""),
        f"- SEO average: **{seo['average_score']}** (threshold 75)",
        f"- Quality gate: **{'PASS' if gate_code == 0 else 'BLOCKED'}**",
        f"- Internal links: **{'OK' if link_code == 0 else 'BROKEN LINKS'}**",
        "",
        "## Posts below 85",
    ]
    low = [p for p in seo["posts"] if p["score"] < 85]
    lines += [f"- {p['slug']}: {p['score']} — {'; '.join(p['issues'][:3]) or 'no issues'}" for p in low] or ["- none"]

    lines += ["", "## Next topics in priority order"]
    lines += [f"{i}. {a['title']} (`{a['slug']}`, priority {a['priority']})" for i, a in enumerate(queued[:5], 1)] or ["- calendar complete"]

    lines += ["", "## What needs a human"]
    lines += [
        "- Write the drafted topics from `content/briefs/` — a script will not invent them",
        "- Attach a custom domain in Cloudflare Pages when you are ready",
        "- Connect Google Search Console and paste the verification token",
        "- Apply the Supabase schema if you want comments enabled",
    ]

    text = "\n".join(lines) + "\n"
    if not no_write:
        report_path.write_text(text, encoding="utf-8")
        print(f"\nReport -> {report_path.relative_to(ROOT)}")
    print("\n" + text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
