#!/usr/bin/env python3
"""Free, no-API-key demand research.

Sources (all public, no credentials):
  * Google autosuggest  -> long-tail breadth, question intent, commercial intent
  * Wikipedia pageviews -> topic interest proxy
  * Wikipedia search    -> resolves a canonical article for pageviews

No SERP/competition data is collected here. Competition is an expert estimate
recorded separately in data/niche_research.json and labelled as estimated.
"""
from __future__ import annotations

import json
import re
import sys
import time
import urllib.parse
import urllib.request

UA = "Mozilla/5.0 (compatible; research-bot/1.0)"
SUGGEST = "https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q={}"
WIKI_SEARCH = (
    "https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch={}"
    "&srlimit=1&format=json"
)
WIKI_PV = (
    "https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/"
    "all-access/user/{}/monthly/{}/{}"
)

QUESTION = re.compile(r"^(how|what|why|can|is|are|does|do|should|when|where|which|will)\b", re.I)
COMMERCIAL = re.compile(
    r"\b(best|top|buy|review|vs|versus|price|cost|cheap|budget|alternative|worth it|"
    r"deal|discount|coupon|near me|for sale)\b",
    re.I,
)


def get_json(url: str, timeout: int = 15):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def suggest(query: str) -> list[str]:
    try:
        data = get_json(SUGGEST.format(urllib.parse.quote(query)))
        return [s for s in data[1] if isinstance(s, str)]
    except Exception:
        return []


def wiki_title(seed: str) -> str | None:
    try:
        data = get_json(WIKI_SEARCH.format(urllib.parse.quote(seed)))
        hits = data["query"]["search"]
        return hits[0]["title"] if hits else None
    except Exception:
        return None


def wiki_pageviews(title: str, months: int = 6) -> int:
    """Total user pageviews over the last `months` complete-ish months."""
    from datetime import date, timedelta

    end = date.today().replace(day=1)
    start = (end - timedelta(days=31 * months)).replace(day=1)
    url = WIKI_PV.format(
        urllib.parse.quote(title.replace(" ", "_")),
        start.strftime("%Y%m%d"),
        end.strftime("%Y%m%d"),
    )
    try:
        data = get_json(url)
        return sum(i["views"] for i in data.get("items", []))
    except Exception:
        return 0


def analyse(seed: str) -> dict:
    variants = [seed, f"how to {seed}", f"best {seed}", f"{seed} for beginners", f"is {seed}"]
    seen: dict[str, None] = {}
    for v in variants:
        for s in suggest(v):
            seen[s.lower()] = None
        time.sleep(0.25)

    for extra in list(seen)[:6]:
        for s in suggest(extra):
            seen[s.lower()] = None
        time.sleep(0.2)

    sugs = list(seen)
    questions = [s for s in sugs if QUESTION.search(s) or s.endswith("?")]
    commercial = [s for s in sugs if COMMERCIAL.search(s)]
    title = wiki_title(seed)
    pv = wiki_pageviews(title) if title else 0

    return {
        "seed": seed,
        "suggestions": sugs,
        "long_tail_count": len(sugs),
        "question_count": len(questions),
        "commercial_count": len(commercial),
        "question_ratio": round(len(questions) / len(sugs), 3) if sugs else 0,
        "commercial_ratio": round(len(commercial) / len(sugs), 3) if sugs else 0,
        "wiki_title": title,
        "wiki_pageviews_6mo": pv,
        "sample_suggestions": sugs[:12],
    }


def main() -> None:
    seeds_file = sys.argv[1] if len(sys.argv) > 1 else "data/niche_seeds.txt"
    out_file = sys.argv[2] if len(sys.argv) > 2 else "data/raw_signals.json"

    with open(seeds_file, encoding="utf-8") as f:
        seeds = [ln.strip() for ln in f if ln.strip() and not ln.startswith("#")]

    results = []
    for i, seed in enumerate(seeds, 1):
        row = analyse(seed)
        results.append(row)
        print(
            f"[{i:>2}/{len(seeds)}] {seed:<38} longtail={row['long_tail_count']:>3} "
            f"q={row['question_ratio']:.2f} c={row['commercial_ratio']:.2f} "
            f"pv6mo={row['wiki_pageviews_6mo']:>8}",
            flush=True,
        )

    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    print(f"\nWrote {len(results)} rows -> {out_file}")


if __name__ == "__main__":
    main()
