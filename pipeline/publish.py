#!/usr/bin/env python3
"""Promote scheduled posts to published when their date arrives.

A post is published only if it passes the quality gate. Failing posts stay
scheduled and are reported, rather than being pushed live to hit a quota.

Usage:
  python3 pipeline/publish.py           # publish anything due
  python3 pipeline/publish.py --dry-run
"""
from __future__ import annotations

import json
import subprocess
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "content/posts"
LOG = ROOT / "data/publish_log.jsonl"
THRESHOLD = 75

sys.path.insert(0, str(ROOT / "pipeline"))
import seo_check  # noqa: E402


def split(text: str) -> tuple[dict, str]:
    if not text.startswith("---"):
        return {}, text
    end = text.find("\n---", 3)
    if end < 0:
        return {}, text
    return (yaml.safe_load(text[3:end]) or {}), text[end + 4 :].strip()


def write(path: Path, data: dict, body: str) -> None:
    fm = yaml.dump(data, sort_keys=False, allow_unicode=True, width=100)
    path.write_text(f"---\n{fm}---\n\n{body}\n", encoding="utf-8")


def main() -> int:
    dry = "--dry-run" in sys.argv
    now = datetime.now(timezone.utc)
    all_posts = []
    due = []

    for path in sorted(POSTS.glob("*.md")):
        data, body = split(path.read_text(encoding="utf-8"))
        data["_body"] = body
        data["_file"] = path.name
        all_posts.append((path, data, body))
        if data.get("status") != "scheduled":
            continue
        published = data.get("published")
        dt = published if isinstance(published, datetime) else datetime.fromisoformat(str(published))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        if dt <= now:
            due.append((path, data, body, dt))

    if not due:
        print(f"No scheduled posts are due (checked {len(all_posts)} files).")
        return 0

    titles = Counter((d.get("title") or "").strip() for _, d, _ in all_posts)
    descs = Counter((d.get("description") or "").strip() for _, d, _ in all_posts)

    published_count = 0
    for path, data, body, dt in due:
        result = seo_check.analyse(data, titles, descs)
        if result["score"] < THRESHOLD:
            print(f"  SKIP {path.name}: score {result['score']} < {THRESHOLD}")
            for issue in result["issues"][:3]:
                print(f"       - {issue}")
            continue

        print(f"  PUBLISH {path.name} (due {dt.date()}, score {result['score']})")
        if dry:
            published_count += 1
            continue

        data["status"] = "published"
        data.pop("_body", None)
        data.pop("_file", None)
        write(path, data, body)
        LOG.parent.mkdir(parents=True, exist_ok=True)
        with LOG.open("a", encoding="utf-8") as f:
            f.write(json.dumps({"slug": data.get("slug"), "at": now.isoformat(timespec="seconds"), "score": result["score"]}) + "\n")
        published_count += 1

    if published_count and not dry:
        print("\nRegenerating images and rebuilding…")
        subprocess.run([sys.executable, "pipeline/make_images.py"], cwd=ROOT, check=True)
        subprocess.run(["node", "site/build.mjs"], cwd=ROOT, check=True)

    print(f"\n{'Would publish' if dry else 'Published'} {published_count} post(s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
