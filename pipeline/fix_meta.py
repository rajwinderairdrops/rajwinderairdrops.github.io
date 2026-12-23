#!/usr/bin/env python3
"""Puts the primary keyword into meta descriptions that never mention it.

    python3 pipeline/fix_meta.py --dry-run
    python3 pipeline/fix_meta.py

The keyword goes at the front, where search results cut off first, and the article's own sentences
follow behind it. Nothing is invented: the description still says exactly what the article says.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "content/posts"
LIMIT = 160


def read_field(lines: list[str], name: str) -> tuple[str, int, int] | None:
    """Returns the value and the first and last line it occupies; a wrapped value spans lines."""
    start = None
    for i, line in enumerate(lines):
        if re.match(rf"^{name}:", line):
            start = i
            break
    if start is None:
        return None

    value = re.sub(rf"^{name}:\s*", "", lines[start])
    end = start
    while end + 1 < len(lines) and lines[end + 1][:1] in (" ", "\t") and lines[end + 1].strip():
        end += 1
        value += " " + lines[end].strip()

    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
        value = value[1:-1]
    return value, start, end


def fit_sentences(text: str, room: int) -> str:
    """Keeps whole sentences that fit, drops the rest. Never leaves a half sentence behind."""
    if len(text) <= room:
        return text
    out = ""
    for sentence in re.split(r"(?<=[.!?])\s+", text):
        candidate = f"{out} {sentence}".strip() if out else sentence
        if len(candidate) > room:
            break
        out = candidate
    return out.strip()


def rewrite(path: Path, dry: bool) -> str | None:
    text = path.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not m:
        return None

    lines = m.group(1).split("\n")
    description = read_field(lines, "description")
    keyword = read_field(lines, "primary_keyword")
    if not description or not keyword:
        return None

    desc, start, end = description
    kw = keyword[0]
    if not desc or not kw or kw.lower() in desc.lower():
        return None

    head = kw[0].upper() + kw[1:]
    body = fit_sentences(desc, LIMIT - len(head) - 2)
    if len(body) < 60:
        return None
    new = (head + ": " + body).replace('"', "'")

    if dry:
        return f"{path.stem}\n  old: {desc}\n  new: {new}"

    lines[start : end + 1] = [f'description: "{new}"']
    path.write_text("---\n" + "\n".join(lines) + "\n---\n" + text[m.end(0):], encoding="utf-8")
    return f"{path.stem}: {new}"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    changed = 0
    for path in sorted(POSTS.glob("*.md")):
        out = rewrite(path, args.dry_run)
        if out:
            changed += 1
            if args.dry_run and changed <= 6:
                print(out)
    print(f"{'would change' if args.dry_run else 'changed'} {changed} descriptions")
    return 0


if __name__ == "__main__":
    sys.exit(main())
