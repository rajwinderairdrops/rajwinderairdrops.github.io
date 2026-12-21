#!/usr/bin/env python3
"""Attach a sources section to every article.

    python3 pipeline/add_sources.py --dry-run
    python3 pipeline/add_sources.py

Every URL in data/sources.json was fetched before being added. Government pages
that refuse automated requests (USDA FSIS, FoodSafety.gov) are marked
`bot_blocked` - the URL is canonical and stable, and the note says so rather than
pretending the check passed.

Sources are chosen by topic overlap with the article's title, tags and primary
keyword, so a wok article cites the wok reference and a knife article does not.
"""
from __future__ import annotations

import argparse
import json
import pathlib
import re

import yaml

POSTS = pathlib.Path("content/posts")
LIBRARY = pathlib.Path("data/sources.json")
MARKER = "## Sources"


def choose(sources: list[dict], post: dict, limit: int = 4) -> list[dict]:
    haystack = " ".join(
        [post.get("title", ""), post.get("primary_keyword", ""), post.get("category", "")]
        + [str(t) for t in (post.get("tags") or [])]
        + [str(p.get("name", "")) for p in (post.get("products") or [])]
    ).lower()

    scored = []
    for source in sources:
        hits = sum(1 for topic in source["topics"] if topic in haystack)
        if hits:
            scored.append((hits, source))
    scored.sort(key=lambda pair: -pair[0])

    picked = [s for _, s in scored[:limit]]
    # A safety or temperature claim needs the government reference even when the
    # wording of the article does not happen to contain a matching topic word.
    if not any("usda" in s["url"] or "foodsafety" in s["url"] for s in picked):
        safety = next((s for s in sources if "foodsafety.gov" in s["url"]), None)
        if safety:
            picked.append(safety)
    return picked


def render(picked: list[dict]) -> str:
    lines = [MARKER, ""]
    for source in picked:
        lines.append(f"- [{source['title']}]({source['url']}) — {source['note']}")
    lines.append("")
    lines.append(
        "These are the references for the technical claims above. Nothing on this "
        "site was tested in a lab, and no product was supplied to us; where a "
        "recommendation rests on specifications and other buyers' reports rather "
        "than first-hand use, the article says so."
    )
    return "\n".join(lines) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--force", action="store_true", help="rewrite existing source sections")
    args = parser.parse_args()

    sources = json.loads(LIBRARY.read_text())["sources"]
    changed = 0

    for path in sorted(POSTS.glob("*.md")):
        raw = path.read_text()
        parts = raw.split("---")
        front = yaml.safe_load(parts[1])
        body = "---".join(parts[2:])

        if MARKER in body and not args.force:
            continue

        picked = choose(sources, front)
        if not picked:
            print(f"  no sources matched: {front['slug']}")
            continue

        if MARKER in body:
            body = re.split(rf"\n{MARKER}\n", body)[0].rstrip() + "\n\n" + render(picked)
        else:
            body = body.rstrip() + "\n\n" + render(picked)

        if not args.dry_run:
            path.write_text("---".join([parts[0], parts[1]]) + "---" + body)
        changed += 1

    verb = "would update" if args.dry_run else "updated"
    print(f"{verb} {changed} articles with {len(sources)} available sources")


if __name__ == "__main__":
    main()
