#!/usr/bin/env python3
"""Replace product entries that never resolved with ones that did.

A product whose query never produced a real Amazon listing renders as a search
link. A search link earns nothing and looks like filler. This drops those and
tops the article back up from the same topical cluster, so every article ends up
with at least five working /dp/ links and no search fallbacks.

    python3 pipeline/prune_products.py --dry-run
    python3 pipeline/prune_products.py
"""
from __future__ import annotations

import argparse
import json
import pathlib
import sys

import yaml

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from expand_products import ASSIGN, CLUSTERS  # noqa: E402

POSTS = pathlib.Path("content/posts")
PICKS = pathlib.Path("data/amazon-picks.json")
MIN_PRODUCTS = 5

CATEGORY_CLUSTER = {
    "cast-iron": "cast_iron_care",
    "carbon-steel": "carbon_steel_care",
    "knives": "knife_care",
    "care-repair": "board",
    "stainless-steel": "stainless",
    "buying-guides": "cookware_compare",
}

KEYWORD_CLUSTER = [
    ("honing", "knife_hone"),
    ("strop", "knife_hone"),
    ("sharp", "knife_sharpen"),
    ("whetstone", "knife_sharpen"),
    ("grit", "knife_sharpen"),
    ("cutting board", "board"),
    ("sanitize", "board"),
    ("wok", "wok"),
    ("season", "cast_iron_season"),
    ("rust", "cast_iron_care"),
    ("stainless", "stainless"),
    ("dutch oven", "cast_iron_cook"),
    ("temperature", "temperature"),
    ("induction", "induction"),
    ("store", "knife_care"),
    ("knife", "knife_buy"),
]


def cluster_for(slug: str, front: dict) -> str:
    if slug in ASSIGN:
        return ASSIGN[slug]
    hay = " ".join(
        [front.get("title", ""), front.get("primary_keyword", "")]
        + [str(t) for t in (front.get("tags") or [])]
    ).lower()
    for word, cluster in KEYWORD_CLUSTER:
        if word in hay:
            return cluster
    return CATEGORY_CLUSTER.get(front.get("category", ""), "cookware_compare")


def catalogue(cluster: str, picks: dict) -> list[dict]:
    rows = []
    for query, why in CLUSTERS[cluster]:
        pick = picks.get(query) or {}
        if pick.get("status") != "picked" or not pick.get("link"):
            continue
        rows.append({
            "name": pick["title"].split(",")[0].strip()[:70].replace('"', "'"),
            "why": why.replace('"', "'"),
            "query": query,
            "_price": pick.get("price") or 0,
        })
    rows.sort(key=lambda r: -r["_price"])
    return rows


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    picks = json.loads(PICKS.read_text())
    touched = 0

    for path in sorted(POSTS.glob("*.md")):
        raw = path.read_text()
        if not raw.startswith("---\n"):
            continue
        parts = raw.split("---\n")
        if len(parts) < 3:
            continue
        head, rest = parts[1], "---\n".join(parts[2:])
        front = yaml.safe_load(head) or {}
        products = front.get("products") or []
        if not products:
            continue

        kept = [
            p for p in products
            if (picks.get(p.get("query", "")) or {}).get("status") == "picked"
        ]
        dropped = len(products) - len(kept)
        used = {p["query"] for p in kept}

        if len(kept) < MIN_PRODUCTS:
            for row in catalogue(cluster_for(path.stem, front), picks):
                if row["query"] in used:
                    continue
                row.pop("_price")
                kept.append(row)
                used.add(row["query"])
                if len(kept) >= MIN_PRODUCTS:
                    break

        if len(kept) == len(products) and not dropped:
            continue

        if not args.dry_run:
            lines = head.split("\n")
            start = next(i for i, l in enumerate(lines) if l.strip() == "products:")
            end = next(
                (i for i in range(start + 1, len(lines))
                 if lines[i] and not lines[i].startswith(" ")),
                len(lines),
            )
            block = ["products:"]
            for p in kept:
                block += [
                    f'  - name: "{p["name"]}"',
                    f'    why: "{p["why"]}"',
                    f'    query: "{p["query"]}"',
                ]
            lines[start:end] = block
            head = "\n".join(lines)
            path.write_text("---\n" + head + "---\n" + rest)

        touched += 1
        print(f"  {path.stem:42s} dropped {dropped}, now {len(kept)}")

    verb = "would fix" if args.dry_run else "fixed"
    print(f"{verb} {touched} articles")


if __name__ == "__main__":
    main()
