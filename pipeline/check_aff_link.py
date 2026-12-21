#!/usr/bin/env python3
"""Resolve an affiliate short link and say whether it is usable on this site.

    python3 pipeline/check_aff_link.py https://bitli.in/7uFcC2y ...

EarnKaro mints two kinds of link:

  visitproduct/<id>/PPS<id>-<Name>-Catcard-<n>   a deal or category card
  visitproduct/<id>/PPS<id>-<Name>                an actual product
  visitretailer/<id>                              a whole store front page

Only a real product page converts. A store front page drops the reader on a
homepage, and a deal card points at something this site does not discuss.
"""
from __future__ import annotations

import re
import sys
import urllib.error
import urllib.request

# Merchant name (from the resolved URL) -> what this site is about.
FIT = {
    "flipkart": "general store - usable for cookware, applied sitewide",
    "amazon": "usable",
    "myntra": "fashion - not usable here",
    "ajio": "fashion - not usable here",
    "hummel": "sportswear - not usable here",
    "kerala ayurveda": "supplements - not usable here",
    "art of puja": "puja items - not usable here",
    "hamara mall": "deals and cosmetics - not usable here",
    "ageasy": "senior care - not usable here",
    "wondergifts": "gifting - not usable here",
}


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def resolve(url: str) -> tuple[str, str, str]:
    """Return (final_url, og_title, kind)."""
    opener = urllib.request.build_opener(_NoRedirect)
    for _ in range(6):
        try:
            r = opener.open(
                urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}),
                timeout=20,
            )
            html = r.read().decode(errors="ignore")
            title = (re.findall(r'og:title" content="([^"]*)"', html) or ["?"])[0]
            return url, title, _kind(url)
        except urllib.error.HTTPError as e:
            loc = e.headers.get("Location") or ""
            if not loc:
                return url, "?", _kind(url)
            url = loc
    return url, "?", _kind(url)


def _kind(url: str) -> str:
    if "Catcard" in url:
        return "deal card"
    if "/visitproduct/" in url:
        return "product"
    if "/visitretailer/" in url:
        return "store front page"
    return "unknown"


def main() -> None:
    links = sys.argv[1:]
    if not links:
        raise SystemExit(__doc__)
    for link in links:
        final, title, kind = resolve(link)
        fit = FIT.get(title.lower(), "not on the known list - check manually")
        print(f"{link}")
        print(f"   retailer : {title}")
        print(f"   kind     : {kind}")
        print(f"   verdict  : {fit}")
        print()


if __name__ == "__main__":
    main()
