#!/usr/bin/env python3
"""Inventory and defect scan for every published article.

    python3 pipeline/audit_content.py               # summary + worst offenders
    python3 pipeline/audit_content.py --csv out.csv # full inventory
    python3 pipeline/audit_content.py --slug foo    # one article in detail

Flags only what can be judged from the text itself. It cannot tell whether a
claim is true, only whether the article claims things a research-based guide has
no business claiming - a test kitchen it does not have, studies it cannot cite,
or an expert it did not interview.
"""
from __future__ import annotations

import argparse
import csv
import pathlib
import re
import statistics

import yaml

POSTS = pathlib.Path("content/posts")

# Claims that a site with no test kitchen, no lab, and no named staff must not make.
FABRICATION = {
    r"\bwe (tested|test|tried|measured|weighed|ran)\b": "claims hands-on testing",
    r"\bour (tests?|testing|kitchen|lab|team of chefs)\b": "claims a test kitchen",
    r"\bI (tested|tried|measured|own|bought|used for (a|one|\d) year)\b": "first-person testing claim",
    r"\b(studies|research|science) (show|shows|prove|proves|says|confirms)\b": "study claim, needs a citation",
    r"\b(scientists|metallurgists|experts) (say|agree|recommend|found)\b": "expert claim, needs a name",
    r"\btested by\b": "claims third-party testing",
    r"\bour review(ers)?\b": "claims reviewers",
}

# Openers that add words and nothing else.
FILLER_OPENERS = [
    "in today's world",
    "in this ever-evolving",
    "in the world of",
    "whether you're a beginner or",
    "look no further",
    "in conclusion",
    "delve into",
    "it's important to note that",
    "when it comes to",
]

UNITS_F = re.compile(r"\d+\s*°?\s*F\b|\d+\s*degrees? fahrenheit", re.I)
UNITS_C = re.compile(r"\d+\s*°?\s*C\b|\d+\s*degrees? celsius", re.I)


def strip_body(raw: str) -> tuple[dict, str]:
    parts = raw.split("---")
    return yaml.safe_load(parts[1]), "---".join(parts[2:])


def audit(path: pathlib.Path) -> dict:
    front, body = strip_body(path.read_text())
    text = re.sub(r"<[^>]+>", " ", body)
    words = len(text.split())
    lowered = body.lower()

    # Sources and the FAQ live in frontmatter and are rendered by the template,
    # so they are not in the body text at all.
    source_list = len(front.get("sources") or [])
    faq = bool(front.get("faq"))
    internal = len(re.findall(r"\]\((/[a-z0-9\-/]*)\)", body))
    external = len(re.findall(r"\]\((https?://[^\s)]+)\)", body))
    h2 = len(re.findall(r"^##\s+", body, re.M))
    gear = len(re.findall(r"\{\{gear:", body))
    imgs = len(re.findall(r"!\[([^\]]*)\]", body))
    imgs_no_alt = len(re.findall(r"!\[\]\(", body))

    fabrication = [
        rule for rule, why in FABRICATION.items() if re.search(rule, body, re.I)
    ]
    filler = [p for p in FILLER_OPENERS if p in lowered]

    return {
        "slug": front["slug"],
        "title": front["title"],
        "category": front.get("category", ""),
        "intent": front.get("intent", ""),
        "keyword": front.get("primary_keyword", ""),
        "words": words,
        "h2": h2,
        "faq": faq,
        "sources": source_list,
        "internal": internal,
        "external": external,
        "gear": gear,
        "images": imgs,
        "images_no_alt": imgs_no_alt,
        "sources_non_wiki": sum(
            1 for x in (front.get("sources") or []) if "wikipedia.org" not in x["url"]
        ),
        "faq_count": len(front.get("faq") or []),
        "fabrication": "; ".join(fabrication),
        "filler": "; ".join(filler),
        "has_F": bool(UNITS_F.search(body)),
        "has_C": bool(UNITS_C.search(body)),
        "desc_len": len(front.get("description", "") or ""),
        "seo_len": len(front.get("title", "") or ""),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv")
    parser.add_argument("--slug")
    args = parser.parse_args()

    rows = [audit(p) for p in sorted(POSTS.glob("*.md"))]

    if args.slug:
        row = next(r for r in rows if r["slug"] == args.slug)
        for k, v in row.items():
            print(f"{k:16s} {v}")
        return

    if args.csv:
        with open(args.csv, "w", newline="") as fh:
            writer = csv.DictWriter(fh, fieldnames=list(rows[0]))
            writer.writeheader()
            writer.writerows(rows)
        print(f"wrote {len(rows)} rows to {args.csv}")

    words = [r["words"] for r in rows]
    print(f"articles                {len(rows)}")
    print(f"words  min/median/max   {min(words)} / {int(statistics.median(words))} / {max(words)}")
    print(f"under 1000 words        {sum(1 for w in words if w < 1000)}")
    print(f"no FAQ section          {sum(1 for r in rows if not r['faq'])}")
    print(f"fewer than 3 sources    {sum(1 for r in rows if r['sources'] < 3)}")
    print(f"no internal links       {sum(1 for r in rows if r['internal'] == 0)}")
    print(f"no external links       {sum(1 for r in rows if r['external'] == 0)}")
    print(f"images with no alt      {sum(r['images_no_alt'] for r in rows)}")
    print(f"meta desc outside 60-165 {sum(1 for r in rows if not 60 <= r['desc_len'] <= 165)}")
    print(f"seo title over 65 chars {sum(1 for r in rows if r['seo_len'] > 65)}")
    print(f"only one temperature unit {sum(1 for r in rows if r['has_C'] != r['has_F'])}")
    print(f"fabrication risk        {sum(1 for r in rows if r['fabrication'])}")
    print(f"filler openers          {sum(1 for r in rows if r['filler'])}")

    for label, rows_ in (
        ("FABRICATION RISK", [r for r in rows if r["fabrication"]]),
        ("FILLER PHRASES", [r for r in rows if r["filler"]]),
        ("THIN SOURCES", [r for r in rows if r["sources"] < 3]),
    ):
        if rows_:
            print(f"\n{label}")
            for r in rows_:
                detail = r["fabrication"] or r["filler"] or f"{r['sources']} sources"
                print(f"  {r['slug']:44s} {detail}")


if __name__ == "__main__":
    main()
