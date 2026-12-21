#!/usr/bin/env python3
"""Push every resolved product link into the map the build reads.

data/amazon-picks.json is the resolver's cache; data/affiliate-links.json is what
site/build.mjs uses to replace a search URL with a real /dp/ link. When the two
drift, a product resolves but the article still renders a search link, which
earns nothing. This merges the former into the latter.

    python3 pipeline/sync_links.py --dry-run
    python3 pipeline/sync_links.py
"""
from __future__ import annotations

import argparse
import json
import pathlib

PICKS = pathlib.Path("data/amazon-picks.json")
LINKS = pathlib.Path("data/affiliate-links.json")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    picks = json.loads(PICKS.read_text())
    links = json.loads(LINKS.read_text())
    overrides = dict(links.get("overrides") or {})

    added = 0
    for query, pick in picks.items():
        if pick.get("status") != "picked" or not pick.get("link"):
            continue
        if query in overrides:
            continue
        overrides[query] = pick["link"]
        added += 1

    print(f"overrides: {len(links.get('overrides') or {})} -> {len(overrides)} (+{added})")
    if not args.dry_run and added:
        links["overrides"] = dict(sorted(overrides.items()))
        LINKS.write_text(json.dumps(links, indent=2) + "\n")
        print("written")


if __name__ == "__main__":
    main()
