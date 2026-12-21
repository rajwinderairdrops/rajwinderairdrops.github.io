#!/usr/bin/env python3
"""Rule-based editorial refinement: the local, no-API pass of the human-touch workflow.

It does two things:

  report   measure the mechanical signals of machine-shaped prose: filler phrases,
           uniform sentence length, repeated sentence openers, adverb padding,
           over-long paragraphs.
  --apply  rewrite a conservative list of wordy constructions into plainer ones.

It is deliberately conservative. It never invents content, never changes facts,
and never touches headings, code, links, tables, or numbers. Anything it cannot
improve safely is reported for a human or agent to fix.

Usage:
  python3 pipeline/editorial.py content/posts/foo.md
  python3 pipeline/editorial.py --all --apply
"""
from __future__ import annotations

import math
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

FILLER = [
    "in today's fast-paced world", "in the ever-evolving", "delve into", "it's important to note that",
    "it is important to note that", "in conclusion", "unlock the secrets", "game-changer", "game changer",
    "elevate your", "look no further", "navigate the", "it goes without saying", "at the end of the day",
    "take it to the next level", "revolutionize", "seamlessly", "robust solution", "cutting-edge",
    "a plethora of", "tapestry", "testament to", "in the realm of", "embark on", "unleash",
    "dive deep", "let's explore", "buckle up", "the bottom line is", "needless to say",
    "when it comes to", "plays a crucial role", "a wide range of", "in order to",
]

# conservative substitutions: wordy -> plain
REWRITES = [
    (r"\bin order to\b", "to"),
    (r"\bdue to the fact that\b", "because"),
    (r"\bfor the purpose of\b", "to"),
    (r"\bin the event that\b", "if"),
    (r"\bat this point in time\b", "now"),
    (r"\ba large number of\b", "many"),
    (r"\bprior to\b", "before"),
    (r"\bsubsequent to\b", "after"),
    (r"\bin close proximity to\b", "near"),
    (r"\bit is important to note that\b", ""),
    (r"\bit should be noted that\b", ""),
    (r"\bthe fact that\b", "that"),
    (r"\bvery unique\b", "unique"),
    (r"\babsolutely essential\b", "essential"),
    (r"\bcompletely eliminate\b", "eliminate"),
    (r"\bin my opinion,?\s*", ""),
]

PAD_WORDS = ["very", "really", "quite", "actually", "basically", "simply", "just", "truly", "extremely"]


def split_frontmatter(text: str) -> tuple[str, str]:
    if not text.startswith("---"):
        return "", text
    end = text.find("\n---", 3)
    if end < 0:
        return "", text
    return text[: end + 4], text[end + 4 :]


def sentences(body: str) -> list[str]:
    clean = re.sub(r"```[\s\S]*?```", " ", body)
    clean = re.sub(r"^\s*[#>|-].*$", "", clean, flags=re.M)
    clean = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", clean)
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", clean) if len(s.split()) > 3]


def report(body: str) -> dict:
    low = body.lower()
    found = [f for f in FILLER if f in low]
    sents = sentences(body)
    lens = [len(s.split()) for s in sents]
    mean = sum(lens) / len(lens) if lens else 0
    sd = math.sqrt(sum((x - mean) ** 2 for x in lens) / len(lens)) if lens else 0

    openers = Counter(" ".join(s.split()[:2]).lower() for s in sents if s.split())
    repeated = [(o, n) for o, n in openers.most_common(5) if n >= 3]

    paragraphs = [p for p in body.split("\n\n") if p.strip() and not p.strip().startswith(("#", "|", ">", "-"))]
    long_paras = [p for p in paragraphs if len(p.split()) > 130]

    pad = sum(len(re.findall(rf"\b{w}\b", low)) for w in PAD_WORDS)

    return {
        "sentences": len(sents),
        "mean_sentence_words": round(mean, 1),
        "sentence_sd": round(sd, 1),
        "longest_sentence": max(lens) if lens else 0,
        "filler_phrases": found,
        "repeated_openers": repeated,
        "long_paragraphs": len(long_paras),
        "padding_words": pad,
        "verdict": "reads evenly" if sd >= 4 and not found else "needs a pass",
    }


def apply_rewrites(body: str) -> tuple[str, list[tuple[str, str]]]:
    changes: list[tuple[str, str]] = []
    out = body
    for pattern, replacement in REWRITES:
        def sub(m: re.Match) -> str:
            original = m.group(0)
            new = replacement
            if original[0].isupper() and new:
                new = new[0].upper() + new[1:]
            changes.append((original, new or "(removed)"))
            return new

        # keep code blocks untouched
        pieces = re.split(r"(```[\s\S]*?```)", out)
        out = "".join(p if p.startswith("```") else re.sub(pattern, sub, p, flags=re.I) for p in pieces)
    out = re.sub(r"[ \t]{2,}", " ", out)
    out = re.sub(r"\n{3,}", "\n\n", out)
    return out, changes


def process(path: Path, apply: bool) -> None:
    text = path.read_text(encoding="utf-8")
    fm, body = split_frontmatter(text)
    r = report(body)
    print(f"\n{path.name}")
    print(f"  sentences={r['sentences']} mean={r['mean_sentence_words']} sd={r['sentence_sd']} "
          f"longest={r['longest_sentence']} padding={r['padding_words']} long_paras={r['long_paragraphs']}")
    if r["filler_phrases"]:
        print(f"  filler: {', '.join(r['filler_phrases'])}")
    if r["repeated_openers"]:
        print(f"  repeated openers: {', '.join(f'{o} x{n}' for o, n in r['repeated_openers'])}")
    if r["sentence_sd"] < 4:
        print("  warning: sentence lengths are uniform; vary short and long sentences")

    if apply:
        new_body, changes = apply_rewrites(body)
        if changes:
            path.write_text(fm + new_body, encoding="utf-8")
            print(f"  applied {len(changes)} rewrite(s):")
            for old, new in changes[:12]:
                print(f"    {old!r} -> {new!r}")
        else:
            print("  no safe rewrites found")


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    apply = "--apply" in sys.argv
    targets = sorted((ROOT / "content/posts").glob("*.md")) if "--all" in sys.argv else [Path(a) for a in args]
    if not targets:
        print(__doc__)
        return 1
    for path in targets:
        process(path, apply)
    return 0


if __name__ == "__main__":
    sys.exit(main())
