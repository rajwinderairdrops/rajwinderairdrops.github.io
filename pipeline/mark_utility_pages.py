#!/usr/bin/env python3
"""Utility pages that live beside the publication: admin, setup, dashboards, demos.

They are tools, not articles. An indexable page with no description and no canonical is thin
content, and it drags on the pages that do deserve to rank. This stamps each one with a
description, a canonical, and noindex, so the link keeps working and the index stays clean.

    python3 pipeline/mark_utility_pages.py          # rewrite in place
    python3 pipeline/mark_utility_pages.py --check  # report only
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
SITE = "https://rajwinderairdrops.github.io"


def describe(html: str, fallback: str) -> str:
    m = re.search(r"<title>(.*?)</title>", html, re.S | re.I)
    title = re.sub(r"\s+", " ", m.group(1)).strip() if m else fallback
    title = title.replace('"', "'")
    text = f"{title}. Part of the AIThinking extension toolkit, linked directly from the product."
    return text[:155]


def stamp(path: Path, check: bool) -> bool:
    html = path.read_text(encoding="utf-8", errors="ignore")
    if 'name="robots"' in html and "noindex" in html and 'rel="canonical"' in html:
        return False

    rel = path.relative_to(PUBLIC).as_posix()
    page = rel[: -len("index.html")] if rel.endswith("index.html") else rel
    canonical = f"{SITE}/{page}"

    block = ""
    if 'name="description"' not in html:
        block += f'\n<meta name="description" content="{describe(html, page or "Tool")}">'
    if 'rel="canonical"' not in html:
        block += f'\n<link rel="canonical" href="{canonical}">'
    block += '\n<meta name="robots" content="noindex,follow">'

    if check:
        print(f"would stamp {rel}")
        return True

    if re.search(r"</head>", html, re.I):
        html = re.sub(r"</head>", block + "\n</head>", html, count=1, flags=re.I)
    else:
        html = block + "\n" + html
    path.write_text(html, encoding="utf-8")
    print(f"stamped {rel}")
    return True


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()

    targets = [p for p in PUBLIC.rglob("*.html")]
    changed = sum(1 for p in targets if stamp(p, args.check))
    print(f"{'would stamp' if args.check else 'stamped'} {changed} of {len(targets)} pages")
    return 0


if __name__ == "__main__":
    sys.exit(main())
