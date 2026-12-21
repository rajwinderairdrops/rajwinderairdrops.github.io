#!/usr/bin/env python3
"""Submit every URL in dist/sitemap.xml to IndexNow (Bing, Yandex, Naver, Seznam).

Run after deploying:  python3 pipeline/indexnow.py

The key file public/<key>.txt must already be live at the site root, otherwise
the endpoint rejects the submission. Google does not participate in IndexNow;
it needs Search Console.
"""
from __future__ import annotations

import json
import urllib.parse
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITEMAP = ROOT / "dist/sitemap.xml"
ENDPOINT = "https://api.indexnow.org/indexnow"


def sitemap_urls(path: Path) -> list[str]:
    import re

    return re.findall(r"<loc>\s*(.*?)\s*</loc>", path.read_text())


def main() -> int:
    cfg = json.loads((ROOT / "data/indexnow.json").read_text())
    key = cfg["key"]
    key_location = f"https://rajwinderairdrops.github.io{cfg['key_location']}"

    urls = sitemap_urls(SITEMAP)
    if not urls:
        print("No URLs found in sitemap", file=sys.stderr)
        return 1

    host = urllib.parse.urlparse(urls[0]).netloc
    payload = {"host": host, "key": key, "keyLocation": key_location, "urlList": urls}

    req = urllib.request.Request(
        ENDPOINT,
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            print(f"IndexNow {r.status} for {len(urls)} URLs ({host})")
            return 0
    except urllib.error.HTTPError as e:
        print(f"IndexNow failed: {e.code} {e.reason}", file=sys.stderr)
        print(e.read().decode()[:500], file=sys.stderr)
        return 1
    except Exception as e:  # noqa: BLE001
        print(f"IndexNow failed: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":

    sys.exit(main())
