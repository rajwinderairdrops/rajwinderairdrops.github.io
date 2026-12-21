#!/usr/bin/env python3
"""Build data/dashboard.json - the single source for the admin dashboard."""
from __future__ import annotations

import json
import os
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "content/posts"


def read_json(path: Path, default):
    try:
        return json.loads(path.read_text())
    except Exception:
        return default


def main() -> None:
    posts = []
    for path in sorted(POSTS.glob("*.md")):
        text = path.read_text(encoding="utf-8")
        if not text.startswith("---"):
            continue
        end = text.find("\n---", 3)
        data = yaml.safe_load(text[3:end]) or {}
        body = text[end + 4 :]
        data["_words"] = len(body.split())
        data["_file"] = path.name
        data["_humanizer"] = ((data.get("editorial") or {}).get("humanizer") or {})
        posts.append(data)

    seo = read_json(ROOT / "data/seo_report.json", {"posts": [], "average_score": 0})
    gate = read_json(ROOT / "data/gate_report.json", {})
    links = read_json(ROOT / "data/link_report.json", {})
    build = read_json(ROOT / "data/build.json", {})
    calendar = read_json(ROOT / "data/calendar.json", {"articles": []})

    status_counts = Counter(p.get("status", "unknown") for p in posts)
    scores = {r["slug"]: r for r in seo.get("posts", [])}
    grades = Counter(scores[p.get("slug", "")]["grade"] for p in posts if p.get("slug") in scores)

    humanizer = Counter(p["_humanizer"].get("status", "not_run") for p in posts)

    rows = []
    for p in posts:
        slug = p.get("slug") or p["_file"].replace(".md", "")
        s = scores.get(slug, {})
        rows.append(
            {
                "slug": slug,
                "title": p.get("title", ""),
                "status": p.get("status", "draft"),
                "category": p.get("category", ""),
                "published": str(p.get("published", "")),
                "words": p["_words"],
                "score": s.get("score", None),
                "grade": s.get("grade", "?"),
                "issues": s.get("issues", []),
                "humanizer": p["_humanizer"].get("status", "not_run"),
            }
        )
    rows.sort(key=lambda r: (r["status"] != "published", -(r["score"] or 0)))

    cal_published = sum(1 for a in calendar["articles"] if a.get("status") == "published")
    cal_queued = sum(1 for a in calendar["articles"] if a.get("status") == "queued")

    dashboard = {
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "site": {
            "name": "Hone & Season",
            "url": os.environ.get("SITE_URL", "https://honeandseason.pages.dev"),
        },
        "content": {
            "total": len(posts),
            "published": status_counts.get("published", 0),
            "scheduled": status_counts.get("scheduled", 0),
            "draft": status_counts.get("draft", 0),
            "total_words": sum(p["_words"] for p in posts),
            "avg_words": round(sum(p["_words"] for p in posts) / max(1, len(posts))),
        },
        "calendar": {"total": len(calendar["articles"]), "published": cal_published, "queued": cal_queued},
        "quality": {
            "seo_average": seo.get("average_score", 0),
            "threshold": gate.get("threshold", 75),
            "gate_passed": gate.get("passed", None),
            "below_threshold": gate.get("below_threshold", []),
            "structural_problems": gate.get("structural_problems", []),
            "grades": dict(grades),
        },
        "links": {
            "internal_total": links.get("internal_total", 0),
            "external_total": links.get("external_total", 0),
            "broken_internal": links.get("broken_internal", []),
            "external_problems": links.get("external_problems", []),
        },
        "humanizer": {"counts": dict(humanizer)},
        "build": {
            "built_at": build.get("builtAt"),
            "posts": build.get("publishedPosts", 0),
            "tags": build.get("tags", 0),
        },
        "search_console": {
            "status": "not_connected",
            "note": "Add GSC_VERIFICATION and submit /sitemap.xml after attaching the domain. No data is shown until then, because inventing it would be worse than showing nothing.",
        },
        "analytics": {
            "status": "not_connected",
            "note": "Set CF_WEB_ANALYTICS_TOKEN (free, cookieless) and redeploy to collect page views.",
        },
        "monetization": {
            "adsense": {"enabled": bool(os.environ.get("ADSENSE_CLIENT")), "note": "Set ADSENSE_CLIENT after approval."},
            "affiliate": {"enabled": True, "note": "Disclosure pages in place; add real affiliate IDs to links when approved."},
            "readiness": [
                "Privacy policy published",
                "Affiliate disclosure published",
                "Editorial policy published",
                "Contact page published",
                "Original, sourced content (11+ articles)",
                "No artificial traffic or paid placement",
            ],
        },
        "posts": rows,
    }

    out = ROOT / "data/dashboard.json"
    out.write_text(json.dumps(dashboard, indent=2))
    print(f"Dashboard data -> {out.relative_to(ROOT)}")
    print(f"  posts={len(posts)} published={dashboard['content']['published']} seo_avg={dashboard['quality']['seo_average']} gate={dashboard['quality']['gate_passed']}")


if __name__ == "__main__":
    main()
