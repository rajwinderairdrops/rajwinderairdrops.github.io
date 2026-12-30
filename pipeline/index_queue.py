#!/usr/bin/env python3
"""Rank articles for manual indexing requests.

Search Console allows roughly 10-20 manual requests per day, so the order
matters. Articles with many inbound internal links are the hubs the crawler
will reach anyway; those with high value and few links need the request more.

    python3 pipeline/index_queue.py
"""
from __future__ import annotations

import re
from collections import Counter
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/index-queue.md"
SITE = "https://rajwinderairdrops.github.io"

HUBS = [
    ("/", "Homepage"),
    ("/cast-iron/", "Cast iron category"),
    ("/carbon-steel/", "Carbon steel category"),
    ("/knives/", "Knives category"),
    ("/buying-guides/", "Buying guides category"),
    ("/care-repair/", "Care and repair category"),
]


def main() -> None:
    posts: dict[str, dict] = {}
    inbound: Counter = Counter()

    for path in (ROOT / "content/posts").glob("*.md"):
        raw = path.read_text()
        fm = yaml.safe_load(raw.split("---")[1])
        body = raw.split("---", 2)[2]
        slug = fm["slug"]
        text = re.sub(r"<[^>]+>", " ", body)
        posts[slug] = {
            "title": fm["title"],
            "words": len(text.split()),
            "featured": bool(fm.get("featured")),
            "affiliate": bool(fm.get("affiliate")),
        }
        for target in re.findall(r"\]\(/([a-z0-9-]+)/\)", body):
            inbound[target] += 1

    rows = []
    for slug, d in posts.items():
        # Fewer inbound links means the crawler is less likely to find it on its
        # own, so lack of links raises priority rather than lowering it.
        score = (10 - min(inbound[slug], 10)) * 2 + (5 if d["featured"] else 0) \
                + (3 if d["affiliate"] else 0) + d["words"] / 500
        rows.append((round(score, 1), slug, d["title"], inbound[slug], d["words"]))
    rows.sort(reverse=True)

    lines = [
        "# Google indexing queue",
        "",
        "Search Console allows roughly 10-20 manual indexing requests a day.",
        "Work down the list. Score favours pages the crawler is least likely to",
        "find by itself: few inbound links, long, monetised.",
        "",
        "| # | URL | Article | Inbound links | Words |",
        "|---|---|---|---|---|",
    ]
    for i, (_, slug, title, n, w) in enumerate(rows, 1):
        lines.append(f"| {i} | `{SITE}/{slug}/` | {title} | {n} | {w} |")

    lines += ["", "## Pages and category hubs", ""]
    for path, label in HUBS:
        lines.append(f"- {label} — `{SITE}{path}`")

    OUT.write_text("\n".join(lines) + "\n")
    print("\n".join(lines[:18]))
    print(f"\n{len(rows)} articles -> {OUT}")


if __name__ == "__main__":
    main()
