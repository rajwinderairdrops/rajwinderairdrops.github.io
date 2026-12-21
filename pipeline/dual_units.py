#!/usr/bin/env python3
"""Add the other temperature scale wherever an article only uses one.

24 articles give oven and pan temperatures in Celsius only. Most of the audience
reads Fahrenheit first, so each figure gets its conversion in brackets, once -
if the article already carries both scales it is left alone.

    python3 pipeline/dual_units.py --dry-run
    python3 pipeline/dual_units.py
"""
from __future__ import annotations

import argparse
import pathlib
import re

POSTS = pathlib.Path("content/posts")

# 230°C, 230 °C, 230C, 230-250°C, 230–250 °C, 90-95C
RANGE_C = re.compile(r"(?<![\d.])(\d{2,3})\s*[-–]\s*(\d{2,3})\s*°?\s*C(?![\w°])")
SINGLE_C = re.compile(r"(?<![\d.\-–])(\d{2,3})\s*°\s*C(?![\w])")
TO_F = lambda c: round(c * 9 / 5 + 32)


def convert(text: str) -> tuple[str, int]:
    count = 0

    def rng(m):
        nonlocal count
        lo, hi = int(m.group(1)), int(m.group(2))
        count += 1
        return f"{m.group(0)} ({TO_F(lo)}-{TO_F(hi)}°F)"

    def single(m):
        nonlocal count
        count += 1
        return f"{m.group(0)} ({TO_F(int(m.group(1)))}°F)"

    text = RANGE_C.sub(rng, text)
    text = SINGLE_C.sub(single, text)
    return text, count


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    touched = total = 0
    for path in sorted(POSTS.glob("*.md")):
        raw = path.read_text()
        head, sep, body = raw.partition("---\n")
        body_head, sep2, body_rest = body.partition("---\n")
        text = body_rest
        if not text.strip():
            continue
        if re.search(r"°\s*F|\b\d{2,3}\s*F\b", text):
            continue  # already dual
        new, n = convert(text)
        if not n:
            continue
        touched += 1
        total += n
        if not args.dry_run:
            path.write_text(head + sep + body_head + sep2 + new)

    verb = "would add" if args.dry_run else "added"
    print(f"{verb} {total} conversions across {touched} articles")


if __name__ == "__main__":
    main()
