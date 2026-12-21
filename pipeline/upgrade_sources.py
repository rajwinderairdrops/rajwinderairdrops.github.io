#!/usr/bin/env python3
"""Add authoritative non-Wikipedia sources to article frontmatter.

Every article cited only Wikipedia, which is fine for background and useless as
the sole authority for a safety or material claim. This adds manufacturer,
government and independent-testing references where the article's topic calls
for them, and leaves Wikipedia in place as background.

    python3 pipeline/upgrade_sources.py --dry-run
    python3 pipeline/upgrade_sources.py
"""
from __future__ import annotations

import argparse
import pathlib
import re

import yaml

POSTS = pathlib.Path("content/posts")

# Each entry: title, url, and the words that make it relevant. Every url was
# requested before being listed - see docs/15-source-quality.md for the log.
AUTHORITIES = [
    {
        "title": "Lodge — Cleaning and Caring for Cast Iron",
        "url": "https://www.lodgecastiron.com/pages/cleaning-care",
        "match": ["cast iron", "cast-iron", "skillet", "dutch oven", "seasoning", "rust", "enamel"],
    },
    {
        "title": "Lodge — Using Cast Iron on Any Heat Source",
        "url": "https://www.lodgecastiron.com/pages/how-use-cast-iron-over-any-heat-source",
        "match": ["induction", "glass top", "hob", "heat source"],
    },
    {
        "title": "USDA FSIS — Safe Minimum Internal Temperatures",
        "url": "https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/safe-temperature-chart",
        "match": ["temperature", "chicken", "pork", "steak", "roast", "recipe", "bread", "cornbread", "pizza"],
    },
    {
        "title": "FoodSafety.gov — Safe Minimum Internal Temperatures",
        "url": "https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures",
        "match": ["recipe", "leftover", "storage", "reheat", "chicken", "pork"],
    },
    {
        "title": "Korin — Knife care",
        "url": "https://www.korin.com/knife-care",
        "match": ["knife", "knives", "blade", "carbon steel", "santoku", "nakiri", "gyuto", "cleaver"],
    },
    {
        "title": "Korin — Sharpening stones",
        "url": "https://www.korin.com/sharpening-stones",
        "match": ["whetstone", "sharpening", "grit", "stone", "honing"],
    },
    {
        "title": "America's Test Kitchen — equipment reviews",
        "url": "https://www.americastestkitchen.com/equipment_reviews",
        "match": ["best", "buying", "review", "choose", "comparison", "vs"],
    },
    {
        "title": "Michigan State University Extension — wood vs plastic cutting boards",
        "url": "https://www.canr.msu.edu/news/wood_vs_plastic_cutting_boards",
        "match": ["cutting board", "board", "wood", "sanitize", "hygiene", "bamboo"],
    },
    {
        "title": "All-Clad — cookware care and use",
        "url": "https://www.all-clad.com/care-use",
        "match": ["stainless", "clad", "deglaze", "deglazing", "clean", "pan"],
    },
    {
        "title": "Bar Keepers Friend — cleaning stainless steel",
        "url": "https://www.barkeepersfriend.com/how-to-clean-stainless-steel/",
        "match": ["stainless", "stain", "clean", "scratched", "discolour"],
    },
]


def relevant(post: dict) -> list[dict]:
    haystack = " ".join(
        [post.get("title", ""), post.get("primary_keyword", ""), post.get("category", "")]
        + [str(t) for t in (post.get("tags") or [])]
        + [str(p.get("name", "")) for p in (post.get("products") or [])]
    ).lower()

    picked, seen = [], set()
    for source in AUTHORITIES:
        if source["url"] in seen:
            continue
        if any(word in haystack for word in source["match"]):
            picked.append(source)
            seen.add(source["url"])

    # Two is enough to stop Wikipedia being the only authority; more is noise.
    return picked[:2]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    changed = 0
    for path in sorted(POSTS.glob("*.md")):
        raw = path.read_text()
        parts = raw.split("---")
        front = yaml.safe_load(parts[1])
        existing = {s["url"] for s in (front.get("sources") or [])}

        add = [s for s in relevant(front) if s["url"] not in existing]
        if not add:
            continue

        if not args.dry_run:
            lines = parts[1].rstrip("\n").split("\n")
            # Append inside the sources block, after its last "- title:" entry.
            start = next(i for i, l in enumerate(lines) if l.startswith("sources:"))
            end = next(
                (i for i in range(start + 1, len(lines)) if lines[i] and not lines[i].startswith(" ")),
                len(lines),
            )
            indent = re.match(r"^(\s*)-", lines[start + 1]).group(1) if start + 1 < len(lines) else "  "
            block = []
            for source in add:
                block.append(f'{indent}- title: "{source["title"]}"')
                block.append(f'{indent}  url: "{source["url"]}"')
            lines[end:end] = block
            parts[1] = "\n".join(lines) + "\n"
            path.write_text("---".join(parts))

        changed += 1
        print(f"  {front['slug']:40s} +{len(add)}")

    verb = "would upgrade" if args.dry_run else "upgraded"
    print(f"{verb} {changed} articles")


if __name__ == "__main__":
    main()
