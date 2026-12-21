#!/usr/bin/env python3
"""Rank articles by how close a reader is to buying something.

    python3 pipeline/commercial_priority.py

Amazon Associates India approves an application after three qualified sales
within 180 days. A new site gets its first sales from the pages where a reader
has already decided to buy and is looking for which one, not from the pages that
explain what a thing is. This ranks the articles on that basis so promotion and
internal linking can be aimed at them.
"""
from __future__ import annotations

import pathlib
import re

import yaml

BUY_SIGNALS = {
    r"\bbest\b": 3,
    r"\bvs\b|\bversus\b|\bcompared\b": 3,
    r"\bbuy(ing)?\b": 2,
    r"\bwhich\b": 2,
    r"\bworth it\b": 2,
    r"\bunder\b.*\b₹|\bprice\b|\bcost\b|\bcheap\b|\bbudget\b": 2,
    r"\bsize(s)?\b|\bchoose\b|\bpick\b": 1,
    r"\breview\b|\btested\b": 1,
}

# A reader on these pages is usually still learning, not shopping.
INFO_SIGNALS = {
    r"\bwhy\b": -2,
    r"\bwhat is\b|\bwhat are\b": -2,
    r"\bhow (does|do)\b": -1,
    r"\bhistory\b|\borigin\b": -2,
    r"\bmistake\b|\bproblem\b|\bfix\b|\bremove\b": -1,
}


def score(text: str, gear: int, words: int) -> int:
    low = text.lower()
    total = sum(w for pat, w in BUY_SIGNALS.items() if re.search(pat, low))
    total += sum(w for pat, w in INFO_SIGNALS.items() if re.search(pat, low))
    total += min(gear // 3, 4)
    if words >= 1400:
        total += 1
    return total


def main() -> None:
    rows = []
    for path in pathlib.Path("content/posts").glob("*.md"):
        raw = path.read_text()
        front = yaml.safe_load(raw.split("---")[1])
        body = raw.split("---", 2)[2]
        words = len(body.split())
        gear = body.count("{{gear:") + len(front.get("products") or [])
        text = " ".join(
            str(front.get(k, "")) for k in ("title", "primary_keyword", "description")
        )
        rows.append((score(text, gear, words), words, gear, front["slug"]))

    rows.sort(reverse=True)
    print(f"{'score':>5}  {'words':>5}  {'gear':>4}  slug")
    for s, w, g, slug in rows:
        print(f"{s:>5}  {w:>5}  {g:>4}  {slug}")
    print(f"\n{len(rows)} articles. Promote the top of this list first: those readers")
    print("are choosing between products, which is where a first sale comes from.")


if __name__ == "__main__":
    main()
