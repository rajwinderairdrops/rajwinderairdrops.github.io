#!/usr/bin/env python3
"""Site tests. Run with: python3 tests/test_site.py

No test framework required. These are the checks that catch the mistakes that
actually break a static blog: broken internal links, missing metadata, duplicate
titles, invalid JSON-LD, multiple H1s, missing sitemap entries, and leaked
template placeholders.
"""
from __future__ import annotations

import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"

failures: list[str] = []
checks = 0


def check(condition: bool, message: str) -> None:
    global checks
    checks += 1
    if not condition:
        failures.append(message)


class Page(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.h1: list[str] = []
        self.titles: list[str] = []
        self.descriptions: list[str] = []
        self.canonicals: list[str] = []
        self.jsonld: list[str] = []
        self.imgs: list[tuple[str, str]] = []
        self.links: list[str] = []
        self._in: str | None = None
        self._buf = ""

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "h1":
            self._in, self._buf = "h1", ""
        elif tag == "title":
            self._in, self._buf = "title", ""
        elif tag == "script" and a.get("type") == "application/ld+json":
            self._in, self._buf = "jsonld", ""
        elif tag == "meta" and a.get("name") == "description":
            self.descriptions.append(a.get("content", ""))
        elif tag == "link" and a.get("rel") == "canonical":
            self.canonicals.append(a.get("href", ""))
        elif tag == "img":
            self.imgs.append((a.get("src", ""), a.get("alt", "")))
        elif tag == "a" and a.get("href"):
            self.links.append(a["href"])

    def handle_endtag(self, tag):
        if tag == "h1" and self._in == "h1":
            self.h1.append(self._buf.strip())
            self._in = None
        elif tag == "title" and self._in == "title":
            self.titles.append(self._buf.strip())
            self._in = None
        elif tag == "script" and self._in == "jsonld":
            self.jsonld.append(self._buf.strip())
            self._in = None

    def handle_data(self, data):
        if self._in:
            self._buf += data


def main() -> int:
    check(DIST.exists(), "dist/ missing — run `node site/build.mjs` first")
    if not DIST.exists():
        print("FAIL: dist/ missing")
        return 1

    all_pages = sorted(DIST.rglob("*.html"))
    check(len(all_pages) > 15, f"expected more than 15 pages, found {len(all_pages)}")

    titles: dict[str, str] = {}
    descs: dict[str, str] = {}

    for path in all_pages:
        rel = "/" + str(path.relative_to(DIST)).replace("index.html", "").replace("\\", "/")
        html = path.read_text(encoding="utf-8")
        p = Page()
        p.feed(html)

        check(len(p.h1) == 1, f"{rel}: expected exactly one <h1>, found {len(p.h1)}")
        check(len(p.titles) == 1, f"{rel}: expected exactly one <title>")
        check(bool(p.descriptions), f"{rel}: missing meta description")
        check(bool(p.canonicals), f"{rel}: missing canonical link")
        # only rendered text matters; a script legitimately compares against undefined
        visible = re.sub(r"<(script|style)\b.*?</\1>", "", html, flags=re.S | re.I)
        check("undefined" not in visible.lower(), f"{rel}: contains 'undefined'")
        check("{{" not in html, f"{rel}: unrendered template placeholder")

        skip_dupe = "404" in rel or "/search/" in rel or "/page/" in rel
        if p.titles and not skip_dupe:
            title = p.titles[0]
            if title in titles:
                check(False, f"duplicate title: {rel} and {titles[title]}")
            titles[title] = rel
        if p.descriptions and not skip_dupe:
            d = p.descriptions[0]
            if d in descs:
                check(False, f"duplicate description: {rel} and {descs[d]}")
            descs[d] = rel
            check(40 <= len(d) <= 200, f"{rel}: description length {len(d)}")

        for block in p.jsonld:
            try:
                data = json.loads(block)
                check(isinstance(data, dict) and "@context" in data, f"{rel}: JSON-LD missing @context")
            except json.JSONDecodeError as e:
                check(False, f"{rel}: invalid JSON-LD ({e})")

        for src, _alt in p.imgs:
            if src.startswith("/"):
                check((DIST / src.lstrip("/")).exists(), f"{rel}: image not found: {src}")

        for href in p.links:
            if not href.startswith("/"):
                continue
            target = href.split("#")[0].split("?")[0]
            if not target:
                continue
            candidates = [DIST / target.lstrip("/"), DIST / target.lstrip("/") / "index.html"]
            check(any(c.exists() for c in candidates), f"{rel}: broken internal link {href}")

    # sitemap must contain every published article
    sitemap = (DIST / "sitemap.xml").read_text(encoding="utf-8") if (DIST / "sitemap.xml").exists() else ""
    check(bool(sitemap) and "<urlset" in sitemap, "sitemap.xml missing or invalid")
    posts = [
        p.parent for p in all_pages
        if p.name == "index.html" and p.parent.parent == DIST and p.parent.name not in ("search",)
    ]
    for post_dir in posts:
        # a noindex page is deliberately absent from the sitemap; asking for both would fail
        page_html = (post_dir / "index.html").read_text(encoding="utf-8", errors="ignore")
        if "noindex" in page_html:
            continue
        check(f"/{post_dir.name}/" in sitemap, f"sitemap missing /{post_dir.name}/")

    robots = (DIST / "robots.txt").read_text(encoding="utf-8") if (DIST / "robots.txt").exists() else ""
    check("Sitemap:" in robots, "robots.txt has no Sitemap directive")
    check("Disallow: /admin" in robots, "robots.txt does not disallow /admin")

    rss = (DIST / "rss.xml").read_text(encoding="utf-8") if (DIST / "rss.xml").exists() else ""
    check("<rss" in rss and "<item>" in rss, "rss.xml missing or empty")

    index = json.loads((DIST / "search-index.json").read_text(encoding="utf-8")) if (DIST / "search-index.json").exists() else []
    check(len(index) >= 5, f"search index too small ({len(index)})")
    check(all("t" in i and "u" in i for i in index), "search index entries malformed")

    css = (DIST / "assets/main.css").read_text(encoding="utf-8") if (DIST / "assets/main.css").exists() else ""
    check(len(css) > 5000, "stylesheet missing or suspiciously small")
    check("data-theme" in css, "dark mode tokens missing from stylesheet")

    js = (DIST / "assets/app.js").read_text(encoding="utf-8") if (DIST / "assets/app.js").exists() else ""
    check("search-index.json" in js, "client search not wired")

    print(f"{checks} checks, {len(failures)} failure(s)")
    for f in failures[:40]:
        print(f"  FAIL {f}")
    if failures:
        return 1
    print("All site tests passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
