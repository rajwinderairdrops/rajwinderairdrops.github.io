#!/usr/bin/env python3
"""Find demand we have not covered yet.

Google autocomplete is ordered by real query frequency, so the first few
suggestions for a seed are close to that seed's most common follow-up
questions. This collects those, removes anything our existing articles already
answer, and ranks what is left.

Free, no key, no scraping of result pages.

    python3 pipeline/find_gaps.py
"""
from __future__ import annotations

import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/gaps.json"
UA = "Mozilla/5.0 (compatible; hone-and-season-research/1.0)"
SUGGEST = "https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q={}"

SEEDS = [
    "cast iron", "cast iron skillet", "cast iron cleaning", "cast iron seasoning",
    "carbon steel pan", "carbon steel wok", "stainless steel pan",
    "knife sharpening", "knife care", "chef knife", "santoku", "kitchen knife",
    "cutting board", "whetstone", "honing rod", "dutch oven",
]

COMMERCIAL = ("best", "buy", "review", "cheap", "price", "vs", "under", "top")

# Autocomplete returns homonyms: "whetstone climbing" and "cast iron plant" are
# not our subject. A suggestion must mention something we actually cover.
ANCHORS = (
    "knife", "knives", "pan", "pans", "skillet", "wok", "whetstone", "honing",
    "strop", "cutting board", "dutch oven", "seasoning", "sharpening", "sharpener",
    "carbon steel", "cast iron", "stainless", "santoku", "gyuto", "nakiri",
    "chef", "blade", "cleaver", "cookware", "kitchen",
)
BLOCK = ("library", "high school", "climbing", "chocolate", "plant", "juicer",
         "careers", "panels", "near me", "cafe", "restaurant", "river")
QUESTION = ("how", "why", "what", "can", "should", "does", "when", "is")


def suggest(seed: str) -> list[str]:
    url = SUGGEST.format(urllib.parse.quote(seed))
    try:
        with urllib.request.urlopen(
            urllib.request.Request(url, headers={"User-Agent": UA}), timeout=15
        ) as r:
            data = json.loads(r.read().decode("utf-8", "replace"))
        return [s.lower().strip() for s in data[1]]
    except Exception:
        return []


def tokens(text: str) -> set[str]:
    return {t for t in re.findall(r"[a-z0-9]+", text.lower()) if len(t) > 2}


def load_coverage() -> list[tuple[str, set[str]]]:
    covered = []
    for p in (ROOT / "content/posts").glob("*.md"):
        raw = p.read_text()
        fm = yaml.safe_load(raw.split("---")[1])
        text = " ".join([
            str(fm.get("title", "")),
            str(fm.get("primary_keyword", "")),
            str(fm.get("slug", "")),
            " ".join(fm.get("tags") or []),
        ])
        covered.append((fm.get("slug", p.stem), tokens(text)))
    return covered


def score(query: str, position: int) -> float:
    words = query.split()
    s = max(0.0, 1.0 - position * 0.12)
    s += 0.25 if any(c in query for c in COMMERCIAL) else 0.0
    s += 0.15 if query.startswith(QUESTION) else 0.0
    s += 0.10 if 3 <= len(words) <= 6 else 0.0
    return round(s, 3)


def main() -> None:
    covered = load_coverage()
    covered_tokens = set().union(*(t for _, t in covered))

    seen: dict[str, dict] = {}
    for seed in SEEDS:
        for pos, q in enumerate(suggest(seed)):
            if q in seen:
                continue
            if not any(a in q for a in ANCHORS):
                continue
            if any(b in q for b in BLOCK):
                continue
            qt = tokens(q)
            if not qt:
                continue
            overlap = len(qt & covered_tokens) / len(qt)
            seen[q] = {
                "query": q,
                "seed": seed,
                "position": pos,
                "coverage_overlap": round(overlap, 2),
                "score": score(q, pos),
                "intent": "commercial" if any(c in q for c in COMMERCIAL) else
                          ("question" if q.startswith(QUESTION) else "informational"),
            }
        time.sleep(0.4)

    rows = sorted(seen.values(), key=lambda r: r["score"], reverse=True)
    gaps = [r for r in rows if r["coverage_overlap"] < 0.75]

    OUT.write_text(json.dumps({"generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                               "total_suggestions": len(rows), "gaps": gaps}, indent=2) + "\n")

    print(f"{len(rows)} unique suggestions, {len(gaps)} not already covered\n")
    print(f"{'score':>5}  {'intent':<14} {'query'}")
    for r in gaps[:30]:
        print(f"{r['score']:>5}  {r['intent']:<14} {r['query']}")


if __name__ == "__main__":
    main()
