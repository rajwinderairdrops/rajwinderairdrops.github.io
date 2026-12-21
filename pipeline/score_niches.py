#!/usr/bin/env python3
"""Score candidate niches and rank them.

Measured inputs come from pipeline/research_keywords.py (data/raw_signals.json):
  long_tail_count, question_ratio, commercial_ratio, wiki_pageviews_6mo

Estimated inputs are EXPERT JUDGEMENT and are labelled `estimated` in the output.
They exist because no free, no-key SERP/CPC API is available in this environment.

Composite score (0-100):
  demand      0-35   measured
  commercial  0-25   measured ratio + estimated monetisation fit
  competition 0-25   estimated (inverted: low competition scores high)
  feasibility 0-15   estimated (can original, verifiable content be produced?)
"""
from __future__ import annotations

import json
import math
from pathlib import Path

# seed -> (competition 1-10, monetisation 1-10, feasibility 1-10, note)
EXPERT: dict[str, tuple[int, int, int, str]] = {
    "cast iron cookware": (7, 8, 8, "Established brands own head terms; long-tail care problems are weakly served."),
    "carbon steel pan": (4, 9, 8, "Few dedicated sites; forum results rank, which signals a weak SERP."),
    "sourdough bread baking": (7, 7, 8, "Deep hobby audience, many strong blogs."),
    "espresso at home": (6, 9, 7, "High equipment spend; specialist sites dominate reviews."),
    "food fermentation": (5, 5, 7, "Passionate audience, low commercial density."),
    "food dehydrator": (5, 6, 7, "Device reviews crowded by big publishers."),
    "hydroponic gardening": (6, 7, 7, "Kit-heavy affiliate market."),
    "container gardening": (6, 6, 7, "Seasonal traffic swings."),
    "houseplant care": (8, 6, 6, "Very crowded, strong incumbents."),
    "composting at home": (3, 5, 7, "Highest measured question ratio; government/extension pages rank, few modern blogs."),
    "raised bed gardening": (6, 6, 7, "Seasonal."),
    "bike maintenance": (5, 8, 7, "Park Tool dominates; practical long-tail still open."),
    "bike commuting": (4, 6, 7, "Smaller audience."),
    "car maintenance": (7, 6, 5, "Needs vehicle-specific accuracy; liability risk."),
    "air purifier": (8, 9, 6, "Wirecutter/NYT own the category."),
    "dehumidifier": (7, 8, 6, "Review-led, high spend."),
    "mold in house": (8, 6, 5, "YMYL-adjacent; remediation industry dominates."),
    "sleep hygiene": (8, 6, 6, "Sleep Foundation and clinics dominate."),
    "mattress buying": (10, 10, 5, "Most competitive affiliate vertical; avoid."),
    "home office ergonomics": (6, 7, 7, "Moderate competition, strong intent."),
    "standing desk": (8, 8, 6, "Heavily reviewed."),
    "mechanical keyboard": (6, 8, 6, "Enthusiast community, strong affiliate."),
    "home server self hosting": (4, 6, 8, "Technical audience, low commercial density."),
    "note taking app": (7, 6, 7, "Software affiliate is weak."),
    "password manager": (7, 6, 7, "Security YMYL; trust barrier for new sites."),
    "budgeting app": (8, 8, 6, "Finance YMYL."),
    "credit score": (10, 9, 4, "Finance YMYL; near-impossible for a new site."),
    "index fund investing": (9, 9, 4, "Finance YMYL."),
    "meal planning": (7, 6, 7, "Recipe incumbents."),
    "pressure cooking": (5, 6, 8, "Good long-tail, moderate competition."),
    "knife sharpening": (4, 9, 8, "Highest measured commercial ratio; low competition, tool-heavy affiliate."),
    "bread baking": (7, 6, 8, "Crowded by recipe sites."),
    "sewing machine": (6, 8, 6, "Highest commercial ratio; needs machine knowledge."),
    "knitting": (6, 6, 6, "Patterns drive traffic, hard to monetise."),
    "woodworking": (6, 7, 6, "Strong affiliate, needs project imagery."),
    "power tools": (7, 8, 5, "Testing-dependent reviews."),
    "3d printing": (5, 7, 7, "Technical, fast-moving."),
    "drone photography": (6, 7, 5, "Regulation-heavy."),
    "van life": (6, 7, 6, "Lifestyle content, seasonal."),
    "backpacking gear": (8, 8, 5, "Testing-dependent."),
    "dog training": (7, 6, 5, "Animal behaviour claims need credentials."),
    "cat care": (7, 6, 6, "Vet-adjacent YMYL."),
    "baby sleep training": (8, 7, 4, "Child health YMYL; avoid."),
    "language learning app": (8, 7, 6, "App affiliate, crowded."),
    "photography for beginners": (7, 7, 7, "Gear affiliate, crowded."),
    "video editing": (8, 7, 6, "Software affiliate, crowded."),
    "ai productivity tools": (6, 8, 7, "Fast-moving; content dates quickly."),
    "excel spreadsheet": (9, 6, 7, "Microsoft owns the SERP."),
    "resume writing": (8, 8, 6, "Career YMYL, crowded."),
    "small apartment organization": (8, 7, 7, "Apartment Therapy dominates; low measured question ratio."),
}


def norm(value: float, lo: float, hi: float) -> float:
    if hi <= lo:
        return 0.0
    return max(0.0, min(1.0, (value - lo) / (hi - lo)))


def score(row: dict) -> dict:
    seed = row["seed"]
    comp, monet, feas, note = EXPERT.get(seed, (6, 5, 5, "No expert note recorded."))

    pv = row["wiki_pageviews_6mo"]
    demand = (
        14 * norm(row["long_tail_count"], 25, 95)
        + 9 * norm(row["question_ratio"], 0.10, 0.55)
        + 12 * norm(math.log10(pv + 1), 2.0, 6.0)
    )
    commercial = 15 * norm(row["commercial_ratio"], 0.08, 0.45) + 10 * (monet / 10)
    competition = 25 * (1 - (comp - 1) / 9)
    feasibility = 15 * (feas / 10)
    total = demand + commercial + competition + feasibility

    return {
        **{k: row[k] for k in (
            "seed", "long_tail_count", "question_ratio", "commercial_ratio",
            "wiki_title", "wiki_pageviews_6mo", "sample_suggestions")},
        "measured": ["long_tail_count", "question_ratio", "commercial_ratio", "wiki_pageviews_6mo"],
        "estimated": {
            "competition_1_10": comp,
            "monetisation_fit_1_10": monet,
            "content_feasibility_1_10": feas,
            "note": note,
        },
        "scores": {
            "demand_35": round(demand, 1),
            "commercial_25": round(commercial, 1),
            "competition_25": round(competition, 1),
            "feasibility_15": round(feasibility, 1),
            "total_100": round(total, 1),
        },
    }


def main() -> None:
    rows = json.loads(Path("data/raw_signals.json").read_text(encoding="utf-8"))
    scored = sorted((score(r) for r in rows), key=lambda r: -r["scores"]["total_100"])
    Path("data/niche_research.json").write_text(json.dumps(scored, indent=2), encoding="utf-8")

    print(f"{'rank':>4}  {'niche':<34} {'total':>6} {'dem':>5} {'com':>5} {'cmp':>5} {'fea':>5}")
    for i, r in enumerate(scored, 1):
        s = r["scores"]
        print(
            f"{i:>4}. {r['seed']:<34} {s['total_100']:>6} {s['demand_35']:>5} "
            f"{s['commercial_25']:>5} {s['competition_25']:>5} {s['feasibility_15']:>5}"
        )


if __name__ == "__main__":
    main()
