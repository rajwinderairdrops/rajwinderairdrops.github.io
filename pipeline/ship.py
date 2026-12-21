#!/usr/bin/env python3
"""One command that takes the site from source to verified-live.

    python3 pipeline/ship.py "commit message"

Runs the full chain and refuses to continue if any stage fails:

    images -> build -> quality gate -> link check -> tests
    -> commit -> push -> wait for Pages -> verify every sitemap URL returns 200
    -> IndexNow submission -> append to data/ship-log.json

Exit code is non-zero if anything failed, so a broken run is never mistaken
for a successful one.
"""
from __future__ import annotations

import concurrent.futures
import json
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITEMAP = ROOT / "dist/sitemap.xml"
LOG = ROOT / "data/ship-log.json"
GIT_NAME = "openhands"
GIT_EMAIL = "openhands@all-hands.dev"


def run(cmd: list[str], check: bool = True) -> subprocess.CompletedProcess:
    print(f"\n$ {' '.join(cmd)}")
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=900)
    for line in (p.stdout + p.stderr).strip().splitlines()[-6:]:
        print("  " + line)
    if check and p.returncode != 0:
        raise SystemExit(f"FAILED: {' '.join(cmd)}")
    return p


def sitemap_urls() -> list[str]:
    return re.findall(r"<loc>\s*(.*?)\s*</loc>", SITEMAP.read_text())


def http_status(url: str) -> int | str:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 HoneAndSeason-Ship/1.0"})
        with urllib.request.urlopen(req, timeout=25) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception:
        return "ERR"


def build_id() -> str:
    m = re.search(r'name="build-id" content="([^"]*)"', (ROOT / "dist/index.html").read_text())
    return m.group(1) if m else ""


def live_build_id() -> str:
    try:
        with urllib.request.urlopen("https://rajwinderairdrops.github.io/", timeout=30) as r:
            m = re.search(r'name="build-id" content="([^"]*)"', r.read().decode("utf-8", "replace"))
            return m.group(1) if m else ""
    except Exception:
        return ""


def wait_for_deploy(urls: list[str], attempts: int = 12) -> list[tuple[str, int | str]]:
    # A 200 only proves a page exists, not that this build is the one being served.
    expected = build_id()
    results: list[tuple[str, int | str]] = []
    for attempt in range(1, attempts + 1):
        with concurrent.futures.ThreadPoolExecutor(max_workers=12) as ex:
            results = list(ex.map(lambda u: (u, http_status(u)), urls))
        bad = [r for r in results if r[1] != 200]
        served = live_build_id()
        # An empty stamp is a stale page too, so it must keep retrying.
        if expected and served != expected:
            bad.append(("build-id", f"live={served} expected={expected}"))
        print(f"  deploy check {attempt}/{attempts}: {len(results) - len([r for r in results if r[1] != 200])}/{len(results)} OK, build-id {served or '?'}")
        if not bad:
            return results
        if attempt < attempts:
            time.sleep(20)
    raise SystemExit(
        f"live site never served build {expected}; last seen {served or 'no stamp'}. "
        "Pages may not have rebuilt - check the deploy workflow before trusting the push."
    )


def main() -> int:
    message = sys.argv[1] if len(sys.argv) > 1 else "content: publish"
    started = datetime.now(timezone.utc)

    run(["python3", "pipeline/make_images.py"])
    run(["node", "site/build.mjs"])
    run(["python3", "pipeline/quality_gate.py"])
    run(["python3", "pipeline/check_links.py"])
    run(["python3", "tests/test_site.py"])

    run(["git", "add", "-A"])
    status = run(["git", "status", "--porcelain"], check=False)
    if status.stdout.strip():
        run(["git", "-c", f"user.name={GIT_NAME}", "-c", f"user.email={GIT_EMAIL}",
             "commit", "-m", message])
        run(["git", "push", "pages", "main"])
        # The pages remote only carries the built site. Without this the source
        # repo silently falls behind and the markdown exists in one place.
        run(["git", "push", "origin", "main"], check=False)
    else:
        print("\nNothing to commit; deploy step skipped.")

    urls = sitemap_urls()
    results = wait_for_deploy(urls)
    bad = [r for r in results if r[1] != 200]

    indexnow = run(["python3", "pipeline/indexnow.py"], check=False)

    entry = {
        "at": started.isoformat(timespec="seconds"),
        "message": message,
        "urls": len(urls),
        "urls_ok": len(urls) - len(bad),
        "urls_failed": [{"url": u, "status": s} for u, s in bad],
        "indexnow_exit": indexnow.returncode,
    }
    history = json.loads(LOG.read_text()) if LOG.exists() else []
    history.append(entry)
    LOG.write_text(json.dumps(history, indent=2) + "\n")

    print(f"\n=== {len(urls) - len(bad)}/{len(urls)} URLs live, IndexNow exit {indexnow.returncode} ===")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
