#!/usr/bin/env python3
"""Technical and editorial SEO analysis for every post.

Produces data/seo_report.json and a readable table. Scoring is deterministic so
it can be used as a publication gate: nothing ships below the threshold.

This is a heuristic reviewer, not a search engine. It catches the mechanical
mistakes (missing description, thin copy, no sources, keyword stuffing,
AI-shaped filler) that are cheap to fix and expensive to publish.
"""
from __future__ import annotations

import json
import math
import re
import sys
from collections import Counter
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "content/posts"

# Phrases that signal generated filler. Not banned words - the check reports
# them so an editor can look at the sentence in context.
AI_FILLER = [
    "in today's fast-paced world", "in the ever-evolving", "delve into", "it's important to note",
    "in conclusion", "unlock the secrets", "game-changer", "game changer", "elevate your",
    "whether you're a beginner or", "look no further", "the world of", "navigate the",
    "it goes without saying", "at the end of the day", "take it to the next level",
    "revolutionize", "seamlessly", "robust solution", "cutting-edge", "plethora",
    "tapestry", "testament to", "in the realm of", "embark on", "unleash",
    "dive deep", "let's explore", "buckle up", "the bottom line is",
]

STOPWORDS = set(
    "a an the and or but if then than that this these those of in on at to for with from by as is are was were be been "
    "being it its it's you your we our they their he she his her not no do does did can could should would may might "
    "will just so about into over under more most much very also there here what which who whom when where why how "
    "का की के है हैं में से को पर और या कि यह वह ये वो कैसे क्या क्यों कौन एक भी तो नहीं करने करें लिए जो हम आप हुआ हुई होता होती".split()
)


def load(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---"):
        raise ValueError(f"{path.name}: missing frontmatter")
    end = text.find("\n---", 3)
    if end < 0:
        raise ValueError(f"{path.name}: unterminated frontmatter")
    data = yaml.safe_load(text[3:end]) or {}
    data["_body"] = text[end + 4 :].strip()
    data["_file"] = path.name
    return data


def words(text: str) -> list[str]:
    # Devanagari is included so Hindi posts are measured, not counted as empty.
    return re.findall(r"[A-Za-z0-9\u0900-\u097F'’-]+", text)


def sentences(text: str) -> list[str]:
    cleaned = re.sub(r"^#{1,6} .*$", "", text, flags=re.M)
    cleaned = re.sub(r"[|>`*_]", " ", cleaned)
    parts = re.split(r"(?<=[.!?।])\s+", cleaned)
    return [p.strip() for p in parts if len(p.strip()) > 25]



def keyword_presence(keyword: str, text: str) -> float:
    """1.0 for the exact phrase, 0.7 if all content words appear, else 0.0."""
    low = text.lower()
    if keyword in low:
        return 1.0
    parts = [w for w in re.findall(r"[a-z0-9\u0900-\u097F]+", keyword) if w not in STOPWORDS]
    if not parts:
        return 0.0
    words = set(re.findall(r"[a-z0-9\u0900-\u097F]+", low))
    return 0.7 if all(p in words for p in parts) else 0.0


def analyse(post: dict, all_titles: Counter, all_descs: Counter) -> dict:
    body = post["_body"]
    title = (post.get("seo_title") or post.get("title") or "").strip()
    h1 = (post.get("title") or "").strip()
    desc = (post.get("description") or "").strip()
    keyword = (post.get("primary_keyword") or "").strip().lower()
    h2s = re.findall(r"^##\s+(.+)$", body, re.M)
    h3s = re.findall(r"^###\s+(.+)$", body, re.M)
    h1s = re.findall(r"^#\s+(.+)$", body, re.M)
    headings = re.findall(r"^(#{2,6})\s+(.+)$", body, re.M)
    body_words = words(re.sub(r"```[\s\S]*?```", " ", body))
    n_words = len(body_words)
    internal = re.findall(r"\]\((/[^)\s]*)\)", body)
    sources = post.get("sources") or []
    faq = post.get("faq") or []

    issues: list[str] = []
    score = 0.0

    # title
    if 30 <= len(title) <= 65:
        score += 8
    else:
        issues.append(f"title length {len(title)} (target 30-65)")

    # description
    if 110 <= len(desc) <= 165:
        score += 8
    else:
        issues.append(f"description length {len(desc)} (target 110-165)")

    # depth
    if n_words >= 1100:
        score += 10
    elif n_words >= 850:
        score += 8
        if n_words < 1000:
            issues.append(f"short: {n_words} words (fine for a focused answer, thin for a cornerstone)")
    else:
        score += 3
        issues.append(f"too thin: {n_words} words")

    # structure
    if len(h2s) >= 3:
        score += 6
    else:
        issues.append(f"only {len(h2s)} H2 headings")
    levels = [len(h[0]) for h in headings]
    hierarchy_ok = all(b - a <= 1 for a, b in zip(levels, levels[1:])) if len(levels) > 1 else True
    if hierarchy_ok:
        score += 4
    else:
        issues.append("heading level skipped")
    if not h1s:
        score += 3
    else:
        issues.append("body contains an H1 (template already renders one)")

    # keyword placement
    if keyword:
        t_score = keyword_presence(keyword, title)
        score += 6 * t_score
        if not t_score:
            issues.append(f"primary keyword not in title: '{keyword}'")
        d_score = keyword_presence(keyword, desc)
        score += 4 * d_score
        if not d_score:
            issues.append("primary keyword not in description")
        first = " ".join(words(body)[:150])
        o_score = keyword_presence(keyword, first)
        score += 4 * o_score
        if not o_score:
            issues.append("primary keyword missing from the opening 150 words")
        h_score = max((keyword_presence(keyword, h) for h in h2s), default=0.0)
        score += 4 * h_score
        if not h_score:
            issues.append("primary keyword not used in any H2")
        density = body.count(keyword) / max(1, n_words) * 100
        if density <= 2.5:
            score += 5
        else:
            issues.append(f"keyword density {density:.1f}% (over 2.5%)")
    else:
        issues.append("no primary_keyword in frontmatter")

    # links and sources
    if len(internal) >= 2:
        score += 6
    else:
        issues.append(f"{len(internal)} internal link(s) (target 2+)")
    if len(sources) >= 2:
        score += 6
    else:
        issues.append(f"{len(sources)} source(s) (target 2+)")

    # media
    if post.get("image_alt"):
        score += 4
    else:
        issues.append("missing image_alt")

    # FAQ
    if len(faq) >= 2:
        score += 4
    else:
        issues.append(f"{len(faq)} FAQ entr(y/ies) (target 2+)")

    # uniqueness
    dupes = []
    if all_titles[title] > 1:
        dupes.append("duplicate title")
    if all_descs[desc] > 1:
        dupes.append("duplicate description")
    if dupes:
        issues.append(" and ".join(dupes))
    else:
        score += 6

    # filler
    low = body.lower()
    hits = [p for p in AI_FILLER if p in low]
    if not hits:
        score += 6
    else:
        issues.append("filler phrases: " + ", ".join(hits[:4]))

    # sentence rhythm
    sents = sentences(body)
    if len(sents) >= 8:
        lens = [len(words(s)) for s in sents]
        mean = sum(lens) / len(lens)
        sd = math.sqrt(sum((x - mean) ** 2 for x in lens) / len(lens))
        if sd >= 4.0:
            score += 4
        else:
            issues.append(f"uniform sentence length (sd {sd:.1f})")
    else:
        issues.append("too few sentences to judge rhythm")

    if len(h1) > 75:
        issues.append(f"H1 is {len(h1)} chars; consider a shorter headline")

    if post.get("updated"):
        score += 2
    else:
        issues.append("no updated date")

    return {
        "file": post["_file"],
        "slug": post.get("slug") or post["_file"].replace(".md", ""),
        "status": post.get("status"),
        "title": title,
        "words": n_words,
        "h2": len(h2s),
        "h3": len(h3s),
        "internal_links": len(internal),
        "sources": len(sources),
        "faq": len(faq),
        "score": round(score, 1),
        "grade": "A" if score >= 88 else "B" if score >= 75 else "C" if score >= 60 else "D",
        "issues": issues,
    }


def main() -> int:
    files = sorted(POSTS.glob("*.md"))
    if not files:
        print("No posts found.")
        return 1

    posts = [load(f) for f in files]
    titles = Counter((p.get("title") or "").strip() for p in posts)
    descs = Counter((p.get("description") or "").strip() for p in posts)
    results = sorted((analyse(p, titles, descs) for p in posts), key=lambda r: r["score"])

    print(f"{'grade':<6}{'score':>6}  {'words':>5} {'h2':>3} {'int':>4} {'src':>4}  slug")
    for r in results:
        print(f"{r['grade']:<6}{r['score']:>6}  {r['words']:>5} {r['h2']:>3} {r['internal_links']:>4} {r['sources']:>4}  {r['slug']}")

    print("\nIssues:")
    for r in results:
        if r["issues"]:
            print(f"  {r['slug']} ({r['score']}):")
            for i in r["issues"]:
                print(f"    - {i}")

    avg = sum(r["score"] for r in results) / len(results)
    report = {
        "average_score": round(avg, 1),
        "posts": results,
        "published": sum(1 for r in results if r["status"] == "published"),
        "threshold": 75,
        "failing": [r["slug"] for r in results if r["status"] == "published" and r["score"] < 75],
    }
    (ROOT / "data/seo_report.json").write_text(json.dumps(report, indent=2))
    print(f"\nAverage score: {avg:.1f}  |  report -> data/seo_report.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
