#!/usr/bin/env python3
"""Flip the Media Studio plan.

    python3 scripts/studio-plan.py on                      # lock everything, Pro on
    python3 scripts/studio-plan.py on --free resize,image-to-pdf
    python3 scripts/studio-plan.py off                     # open everything again

Writes public/media-studio/config.json, the file the live page reads, so one run
changes the studio for every visitor.
"""

from __future__ import annotations

import argparse
import json
import pathlib
import re
import sys

REPO = pathlib.Path(__file__).resolve().parents[1]
PLAN_JS = REPO / "public" / "media-studio" / "lib" / "plan.js"
CONFIG = REPO / "public" / "media-studio" / "config.json"


def feature_ids() -> list[str]:
    source = PLAN_JS.read_text(encoding="utf-8")
    block = source.split("export const FEATURES = {", 1)[1].split("};", 1)[0]
    return re.findall(r'^\s{2}"?([a-z][a-z-]*)"?: \{', block, flags=re.MULTILINE)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("state", choices=["on", "off"], help="on locks the paid tools behind Pro, off opens everything")
    parser.add_argument("--free", default="", help="comma separated tool ids that stay free while Pro is on")
    args = parser.parse_args()

    known = feature_ids()
    if not known:
        print("Could not read the feature list from plan.js", file=sys.stderr)
        return 1

    free: list[str] = []
    for raw in filter(None, (item.strip() for item in args.free.split(","))):
        if raw == "all":
            free = list(known)
            break
        if raw not in known:
            print(f"Unknown tool '{raw}'. Choose from: {', '.join(known)}", file=sys.stderr)
            return 1
        if raw not in free:
            free.append(raw)

    free = [feature for feature in known if feature in free]
    plan = json.loads(CONFIG.read_text(encoding="utf-8")) if CONFIG.exists() else {}
    plan["proEnabled"] = args.state == "on"
    plan["free"] = free

    CONFIG.write_text(json.dumps(plan, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    locked = [feature for feature in known if feature not in free]
    print(f"proEnabled={plan['proEnabled']}  free={free or 'none'}  locked={locked or 'none'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
