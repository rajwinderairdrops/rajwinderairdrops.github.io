#!/usr/bin/env python3
"""Turn Amazon product URLs into tagged affiliate links, and wire them into the site.

    # just show the tagged link
    python3 pipeline/amazon_link.py https://www.amazon.in/Lodge-Cast-Iron-Skillet/dp/B00006JSUA

    # attach it to a product query so every article using that product links to it
    python3 pipeline/amazon_link.py <url> --key "lodge 26cm cast iron skillet"

    # bare ASINs work too
    python3 pipeline/amazon_link.py B00006JSUA

Two reasons this exists rather than copying links out of Associates Central:

1. The affiliate link is just the product URL with the tag on it. Pasting the
   address bar of the product page is enough - no SiteStripe, no share sheet.
2. Amazon blocks scripted access to its product pages, so the ASIN has to come
   from a human who can see the page. Everything after that is mechanical.
"""
from __future__ import annotations

import argparse
import json
import pathlib
import re

AFFILIATES = pathlib.Path("data/affiliates.json")
OVERRIDES = pathlib.Path("data/affiliate-links.json")
ASIN_RE = re.compile(r"(?:/dp/|/gp/product/|/product/|^)([A-Z0-9]{10})(?:[/?]|$)")


def asin_of(value: str) -> str:
    value = value.strip()
    if re.fullmatch(r"[A-Z0-9]{10}", value):
        return value
    match = ASIN_RE.search(value)
    if not match:
        raise ValueError(f"no ASIN found in {value!r}")
    return match.group(1)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("urls", nargs="+")
    parser.add_argument("--key", help="product query used in the articles")
    parser.add_argument("--tag", help="defaults to the tag in data/affiliates.json")
    args = parser.parse_args()

    affiliates = json.loads(AFFILIATES.read_text())
    tag = args.tag or affiliates["programs"]["amazon"]["tag"]
    if not tag:
        raise SystemExit("no tag: set --tag or programs.amazon.tag in data/affiliates.json")

    overrides = {}
    if OVERRIDES.exists():
        overrides = json.loads(OVERRIDES.read_text()).get("overrides", {})

    built = []
    for value in args.urls:
        try:
            asin = asin_of(value)
        except ValueError as exc:
            print(f"skip: {exc}")
            continue
        link = f"https://www.amazon.in/dp/{asin}?tag={tag}"
        built.append((asin, link))
        print(link)

    if args.key and built:
        overrides[args.key] = built[0][1]
        OVERRIDES.write_text(json.dumps({"overrides": overrides}, indent=2) + "\n")
        print(f"\nwired to query {args.key!r} in {OVERRIDES}")
        print("run: node site/build.mjs  (or pipeline/ship.py) to publish")


if __name__ == "__main__":
    main()
