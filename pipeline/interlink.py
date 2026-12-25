#!/usr/bin/env python3
"""Keep every article pointing at its neighbours.

A single article is a dead end: the reader finishes, finds nothing to tap, and
leaves. This rebuilds one marked block at the end of each post with the three
closest articles, so old posts link to new ones and new posts link back.

Selection is deterministic: shared tags, same category, shared keywords, then
title length. Hindi posts only link to Hindi posts, so a cookware reader never
lands on a scheme page and vice versa.

    python3 pipeline/interlink.py            # rewrite the blocks
    python3 pipeline/interlink.py --check    # report only, exit 1 on orphans
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "content/posts"

START = "<!-- interlink:start -->"
END = "<!-- interlink:end -->"
MAX_LINKS = 3

HEADING = {"hi": "और पढ़ें", "en": "Keep reading"}


def load(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---"):
        raise ValueError(f"{path.name}: missing frontmatter")
    end = text.find("\n---", 3)
    meta = yaml.safe_load(text[3:end]) or {}
    body = text[end + 4 :].strip()
    meta["_body"] = body
    meta["_path"] = path
    meta["_head"] = text[: end + 4]
    meta["_raw"] = text
    meta["_slug"] = meta.get("slug") or path.stem
    return meta


def strip_block(body: str) -> str:
    if START in body and END in body:
        head, _, rest = body.partition(START)
        _, _, tail = rest.partition(END)
        return (head + tail).strip()
    return body.strip()


def tokens(post: dict) -> set[str]:
    text = f"{post.get('title', '')} {post.get('description', '')} {post.get('primary_keyword', '')}".lower()
    return {w for w in re.findall(r"[a-z0-9\u0900-\u097F]+", text) if len(w) > 3}


def score(a: dict, b: dict) -> float:
    if a["_slug"] == b["_slug"]:
        return -1.0
    if bool(a.get("lang") == "hi") != bool(b.get("lang") == "hi"):
        return -1.0
    if a.get("status") != "published" or b.get("status") != "published":
        return -1.0
    tags_a = {t.lower() for t in (a.get("tags") or [])}
    tags_b = {t.lower() for t in (b.get("tags") or [])}
    s = 3.0 * len(tags_a & tags_b)
    if a.get("category") and a.get("category") == b.get("category"):
        s += 4.0
    s += 0.6 * len(tokens(a) & tokens(b))
    return s


def build_block(post: dict, others: list[dict]) -> str:
    ranked = sorted(((score(post, o), o) for o in others), key=lambda x: (-x[0], x[1]["_slug"]))
    picks = [o for sc, o in ranked if sc > 0][:MAX_LINKS]
    if len(picks) < 2:  # cold start: fall back to the newest same-language posts
        same_lang = [o for o in others if bool(o.get("lang") == "hi") == bool(post.get("lang") == "hi")]
        picks = [o for o in same_lang if o["_slug"] != post["_slug"]][:MAX_LINKS]
    if not picks:
        return ""
    lang = post.get("lang") or "en"
    heading = HEADING.get(lang, HEADING["en"])
    lines = [START, f"## {heading}", ""]
    for o in picks:
        lines.append(f"- [{o.get('title', o['_slug'])}](/{o['_slug']}/)")
    lines.append(END)
    return "\n".join(lines)


def main() -> int:
    check_only = "--check" in sys.argv
    posts = [load(p) for p in sorted(POSTS.glob("*.md"))]
    written, orphans = 0, []

    for post in posts:
        if post.get("status") != "published":
            continue
        body = strip_block(post["_body"])
        if check_only:
            if len(re.findall(r"\]\(/[^)\s]*\)", body)) < 2:
                orphans.append(post["_slug"])
            continue
        block = build_block(post, posts)
        new_body = f"{body}\n\n{block}\n" if block else f"{body}\n"
        new_text = f"{post['_head']}\n\n{new_body}\n"
        if new_text == post["_raw"]:
            continue
        post["_path"].write_text(new_text, encoding="utf-8")
        written += 1

    if check_only:
        if orphans:
            print(f"{len(orphans)} post(s) with fewer than 2 internal links:")
            for slug in orphans:
                print(f"  - {slug}")
            return 1
        print(f"All {len([p for p in posts if p.get('status') == 'published'])} published posts link onward.")
        return 0

    print(f"Interlink blocks rewritten: {written} post(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
