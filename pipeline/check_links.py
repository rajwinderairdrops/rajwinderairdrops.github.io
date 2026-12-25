#!/usr/bin/env python3
"""Broken link detection for content and the built site.

Internal links are checked against the build output (so a link to an
unpublished or misspelled slug fails). External links are checked over HTTP
with a cache, and reported as warnings because a third-party 403 is not
necessarily a dead page.

Usage:
  python3 pipeline/check_links.py            # check everything
  python3 pipeline/check_links.py --internal # skip network calls
"""
from __future__ import annotations

import json
import re
import sys
import time
import urllib.error
import re
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
CONTENT = [ROOT / "content/posts", ROOT / "content/pages"]
DIST = ROOT / "dist"
CACHE = ROOT / "data/link_cache.json"
# Several retailers serve 404 to anything that is not a browser, which made live
# pages look broken. A real browser UA is the honest way to ask.
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

MD_LINK = re.compile(r"\[[^\]]*\]\(([^)\s]+)")
HTML_HREF = re.compile(r'href="([^"]+)"')
HTML_SRC = re.compile(r'src="([^"]+)"')


def load_cache() -> dict:
    if CACHE.exists():
        try:
            return json.loads(CACHE.read_text())
        except json.JSONDecodeError:
            return {}
    return {}


def save_cache(cache: dict) -> None:
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    CACHE.write_text(json.dumps(cache, indent=2))


FM_URL = re.compile(r"^\s*url:\s*\"?([^\"\s]+)\"?\s*$", re.M)


def collect() -> tuple[set[str], dict[str, list[str]]]:
    internal: set[str] = set()
    external: dict[str, list[str]] = {}

    for folder in CONTENT:
        if not folder.exists():
            continue
        for path in sorted(folder.glob("*.md")):
            text = path.read_text(encoding="utf-8")

            # frontmatter `sources:` URLs
            if text.startswith("---"):
                end = text.find("\n---", 3)
                block = text[3:end] if end > 0 else ""
                for url in FM_URL.findall(block):
                    if url.startswith(("http://", "https://")):
                        external.setdefault(url, []).append(path.name)

            for target in MD_LINK.findall(text):
                if target.startswith(("http://", "https://")):
                    external.setdefault(target, []).append(path.name)
                elif target.startswith(("#", "mailto:")):
                    continue
                else:
                    internal.add(target)

    if DIST.exists():
        for path in DIST.rglob("*.html"):
            rel = path.relative_to(DIST)
            html = path.read_text(encoding="utf-8", errors="ignore")
            for target in HTML_HREF.findall(html) + HTML_SRC.findall(html):
                # Any other scheme (tel:, sms:, javascript:) is not a fetchable page.
                if target.startswith(("http://", "https://", "//", "#", "data:")) or re.match(
                    r"^[a-z][a-z0-9+.-]*:", target
                ):
                    continue
                if target.startswith("/"):
                    internal.add(target)
                else:
                    # relative asset reference from a nested page
                    internal.add("/" + str((rel.parent / target)).replace("\\", "/"))

    return internal, external


def internal_ok(target: str) -> bool:
    # A ${...} fragment is an unexpanded template placeholder in demo markup, not a link.
    if "${" in target:
        return True
    clean = target.split("#")[0].split("?")[0]
    if not clean or clean == "/":
        return (DIST / "index.html").exists()
    rel = clean.lstrip("/")
    candidates = [
        DIST / rel,
        DIST / rel / "index.html",
        DIST / (rel.rstrip("/") + ".html"),
    ]
    return any(c.exists() for c in candidates)


def check_external(url: str, cache: dict, timeout: int = 12) -> tuple[str, int | str]:
    cached = cache.get(url)
    if cached and time.time() - cached.get("checked", 0) < 60 * 60 * 24 * 7:
        return cached["status"], cached.get("code", "")

    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,*/*"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            status, code = "ok", r.status
    except urllib.error.HTTPError as e:
        status, code = ("blocked" if e.code in (401, 403, 429) else "broken"), e.code
    except Exception:
        status, code = "error", ""

    cache[url] = {"status": status, "code": code, "checked": time.time()}
    return status, code


def main() -> int:
    check_external_links = "--internal" not in sys.argv
    internal, external = collect()

    print(f"Internal links: {len(internal)}   External links: {len(external)}\n")

    broken_internal = sorted(t for t in internal if not internal_ok(t))
    for target in broken_internal:
        print(f"  BROKEN internal: {target}")

    if not check_external_links:
        print(f"\n{len(broken_internal)} broken internal link(s). External checks skipped.")
        return 1 if broken_internal else 0

    cache = load_cache()
    bad_external: list[tuple[str, str, object]] = []
    for i, (url, sources) in enumerate(sorted(external.items()), 1):
        status, code = check_external(url, cache)
        if status != "ok":
            bad_external.append((url, status, code))
            print(f"  {status.upper():<8} {code or '':<5} {url}  <- {', '.join(sources[:2])}")
        if i % 10 == 0:
            print(f"  ...checked {i}/{len(external)}", flush=True)

    save_cache(cache)

    print(f"\n{len(broken_internal)} broken internal, {len(bad_external)} external problems.")
    report = {
        "internal_total": len(internal),
        "external_total": len(external),
        "broken_internal": broken_internal,
        "external_problems": [{"url": u, "status": s, "code": c} for u, s, c in bad_external],
    }
    (ROOT / "data/link_report.json").write_text(json.dumps(report, indent=2))
    return 1 if broken_internal else 0


if __name__ == "__main__":
    sys.exit(main())
