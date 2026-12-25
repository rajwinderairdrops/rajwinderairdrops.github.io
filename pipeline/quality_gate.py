#!/usr/bin/env python3
"""Publication gate. Nothing ships below the threshold.

Checks, in order:
  1. Frontmatter completeness and validity
  2. Unique slugs, titles and descriptions
  3. Featured image exists for published posts
  4. SEO/editorial score from seo_check.py

Exit code 0 = pass, 1 = blocked. Used by publish.py and CI.
"""
from __future__ import annotations

import json
import re
import sys
from collections import Counter
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "content/posts"
IMAGES = ROOT / "public/images/posts"
THRESHOLD = 75
REQUIRED = ["title", "description", "slug", "category", "author", "published", "status"]

sys.path.insert(0, str(ROOT / "pipeline"))
import seo_check  # noqa: E402


def main() -> int:
    files = sorted(POSTS.glob("*.md"))
    problems: list[str] = []
    posts = []

    for f in files:
        post = seo_check.load(f)
        posts.append(post)
        slug = post.get("slug") or f.stem
        for field in REQUIRED:
            if not post.get(field):
                problems.append(f"{slug}: missing required field '{field}'")
        if post.get("status") not in ("published", "scheduled", "draft"):
            problems.append(f"{slug}: invalid status '{post.get('status')}'")
        if post.get("status") == "published":
            if not (IMAGES / f"{slug}.png").exists():
                problems.append(f"{slug}: featured image missing (run make_images.py)")
            if not (IMAGES / f"{slug}-640.png").exists():
                problems.append(f"{slug}: 640px image missing (run make_images.py)")
            body_links = re.findall(r"\]\(/[^)\s]*\)", post.get("_body") or "")
            if len(body_links) < 2:
                problems.append(
                    f"{slug}: only {len(body_links)} internal link(s) in the body (run interlink.py)"
                )

    slugs = Counter(p.get("slug") or p["_file"].replace(".md", "") for p in posts)
    for slug, n in slugs.items():
        if n > 1:
            problems.append(f"duplicate slug: {slug} x{n}")
    titles = Counter((p.get("title") or "").strip() for p in posts)
    for t, n in titles.items():
        if n > 1:
            problems.append(f"duplicate title: {t!r} x{n}")

    t_counter = Counter((p.get("title") or "").strip() for p in posts)
    d_counter = Counter((p.get("description") or "").strip() for p in posts)
    results = [seo_check.analyse(p, t_counter, d_counter) for p in posts]

    published = [r for r in results if r["status"] == "published"]
    failing = [r for r in published if r["score"] < THRESHOLD]

    print(f"Gate threshold: {THRESHOLD}   published posts: {len(published)}\n")
    for r in sorted(published, key=lambda x: x["score"]):
        flag = "PASS" if r["score"] >= THRESHOLD else "FAIL"
        print(f"  [{flag}] {r['score']:>5}  {r['slug']}")

    if problems:
        print("\nStructural problems:")
        for p in problems:
            print(f"  - {p}")

    if failing:
        print("\nBelow threshold:")
        for r in failing:
            print(f"  - {r['slug']} ({r['score']}): {'; '.join(r['issues'][:3])}")

    blocked = bool(problems) or bool(failing)
    (ROOT / "data/gate_report.json").write_text(
        json.dumps(
            {
                "threshold": THRESHOLD,
                "passed": not blocked,
                "structural_problems": problems,
                "below_threshold": [{"slug": r["slug"], "score": r["score"], "issues": r["issues"]} for r in failing],
            },
            indent=2,
        )
    )
    print("\nRESULT:", "BLOCKED" if blocked else "PASS")
    return 1 if blocked else 0


if __name__ == "__main__":
    sys.exit(main())
