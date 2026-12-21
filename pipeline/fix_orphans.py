#!/usr/bin/env python3
"""Give orphan articles an inbound internal link.

A page nothing links to is the page Google is least likely to crawl. Each entry
below adds one natural sentence to a well-linked article, pointing at the
orphan. Sentences are written by hand; this script only inserts them, and it
refuses to run if a target slug does not exist.

    python3 pipeline/fix_orphans.py [--dry-run]
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "content/posts"

# (orphan slug, host slug, sentence to append to the host)
LINKS = [
    ("best-carbon-steel-pan", "how-to-season-a-carbon-steel-pan",
     "If you are choosing between models, [best carbon steel pan](/best-carbon-steel-pan/) "
     "covers the thickness and handle differences that actually matter."),
    ("best-carbon-steel-wok", "how-to-season-a-carbon-steel-pan",
     "The same method works on a wok, with a few differences in "
     "[best carbon steel wok](/best-carbon-steel-wok/)."),
    ("carbon-steel-pans-pros-and-cons", "carbon-steel-vs-cast-iron",
     "The full trade-off list, both sides, is in "
     "[carbon steel pans pros and cons](/carbon-steel-pans-pros-and-cons/)."),
    ("cast-iron-seasoning-flaking", "how-to-season-cast-iron-in-the-oven",
     "If your seasoning is already lifting rather than missing, "
     "[cast iron seasoning flaking](/cast-iron-seasoning-flaking/) explains which "
     "of the four causes applies."),
    ("cast-iron-skillet-recipes", "how-to-season-cast-iron-in-the-oven",
     "Once the pan is seasoned, [cast iron skillet recipes](/cast-iron-skillet-recipes/) "
     "has ten dishes that work because of the pan rather than despite it."),
    ("cast-iron-skillet-sizes", "how-to-clean-a-cast-iron-skillet",
     "If you are deciding what to buy rather than how to clean it, "
     "[cast iron skillet sizes](/cast-iron-skillet-sizes/) explains which size does "
     "which job."),
    ("cast-iron-vs-non-stick-pan", "carbon-steel-vs-cast-iron",
     "For the other comparison people ask about, see "
     "[cast iron vs non-stick pan](/cast-iron-vs-non-stick-pan/)."),
    ("cutting-board-designs", "how-to-choose-a-cutting-board",
     "The design features themselves — grain, groove, handles, feet — are ranked in "
     "[cutting board designs](/cutting-board-designs/)."),
    ("dutch-oven-pot-roast", "cast-iron-skillet-with-lid",
     "A lidded pan does most of a Dutch oven's work; "
     "[dutch oven pot roast](/dutch-oven-pot-roast/) is the dish that proves it."),
    ("how-to-cut-an-onion", "knife-skills-for-beginners",
     "The onion is the best practice vegetable, and "
     "[how to cut an onion](/how-to-cut-an-onion/) breaks the technique down step by step."),
    ("how-to-sharpen-scissors", "knife-sharpening-complete-guide",
     "The same stones sharpen scissors too, at a different angle — see "
     "[how to sharpen scissors](/how-to-sharpen-scissors/)."),
    ("kitchen-knife-set", "santoku-vs-chef-knife",
     "If you are buying a set rather than one knife, "
     "[kitchen knife set](/kitchen-knife-set/) explains which pieces are worth paying for."),
    ("knife-care-instructions", "how-to-store-kitchen-knives",
     "The full routine, daily to monthly, is in "
     "[knife care instructions](/knife-care-instructions/)."),
    ("knife-sharpening-stone", "knife-sharpening-complete-guide",
     "Choosing the stone itself — grit, size, type — is covered in "
     "[knife sharpening stone](/knife-sharpening-stone/)."),
    ("why-is-my-carbon-steel-pan-black", "how-to-season-a-carbon-steel-pan",
     "If yours has gone black unevenly, "
     "[why is my carbon steel pan black](/why-is-my-carbon-steel-pan-black/) explains "
     "what the colour means."),
    ("chef-knife-bag", "how-to-store-kitchen-knives",
     "If the knives need to travel rather than store, "
     "[chef knife bag](/chef-knife-bag/) covers what actually protects an edge in transit."),
    ("cutting-board-holder", "how-to-care-for-a-wooden-cutting-board",
     "How you store a board turns out to matter as much as how you wash it — "
     "[cutting board holder](/cutting-board-holder/) explains why flat storage warps it."),
]


def slug_to_path() -> dict[str, Path]:
    paths = {}
    for p in POSTS.glob("*.md"):
        fm = yaml.safe_load(p.read_text().split("---")[1])
        paths[fm["slug"]] = p
    return paths


def main() -> None:
    dry = "--dry-run" in sys.argv
    paths = slug_to_path()

    missing = [s for s in LINKS for s in (s[0], s[1]) if s not in paths]
    if missing:
        raise SystemExit(f"Unknown slugs: {sorted(set(missing))}")

    added = 0
    for orphan, host, sentence in LINKS:
        host_path = paths[host]
        raw = host_path.read_text()
        if f"](/{orphan}/)" in raw:
            print(f"skip  {host} already links to {orphan}")
            continue
        body = raw.rstrip("\n") + f"\n\n{sentence}\n"
        if not dry:
            host_path.write_text(body)
        print(f"link  {orphan}  <-  {host}")
        added += 1

    print(f"\n{added} link(s) {'would be ' if dry else ''}added")


if __name__ == "__main__":
    main()
