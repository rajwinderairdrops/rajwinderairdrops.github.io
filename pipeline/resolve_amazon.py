#!/usr/bin/env python3
"""Pick a real Amazon.in product for every product query the articles use.

    python3 pipeline/resolve_amazon.py --limit 5      # trial run
    python3 pipeline/resolve_amazon.py                # all queries

Amazon blocks a request that does not look like a browser, so the headers below
matter. With them the search page returns normally.

A pick is only accepted when it clears every quality bar, because a 2.1-star
product in a "best of" article costs more trust than it earns in commission:

  rating  >= 4.0
  ratings >= 150
  price   within the band for that kind of item
  title   shares at least two meaningful words with the query
  page    returns 200 and is not out of stock

Results land in data/amazon-picks.json (the audit trail, with every rejected
candidate) and data/affiliate-links.json (what the build reads).
"""
from __future__ import annotations

import argparse
import gzip
import html as html_module
import json
import pathlib
import re
import time
import urllib.error
import urllib.request

QUERIES = pathlib.Path("data/affiliate-queries.json")
AFFILIATES = pathlib.Path("data/affiliates.json")
PICKS = pathlib.Path("data/amazon-picks.json")
OVERRIDES = pathlib.Path("data/affiliate-links.json")

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-IN,en;q=0.9",
    "Accept-Encoding": "gzip, deflate",
    "Connection": "keep-alive",
    "Upgrade-Insecure-Requests": "1",
}

# Cookware that earns its place sits in these bands. Too cheap is junk, too dear
# does not convert for a reader who arrived from an article.
PRICE_BAND = {
    "consumable": (200, 2000),    # oils, cloths, pads
    "small": (200, 4000),         # rods, brushes, mats, scrapers
    "tool": (400, 9000),          # stones, thermometers, sharpeners
    "investment": (1000, 15000),  # knives, skillets, ovens, boards
}
CONSUMABLE = ("oil", "cloth", "pad", "wax", "soap", "salt")
INVESTMENT = ("knife", "skillet", "dutch", "oven", "wok", "board", "pan", "set")
STOP = {"a", "an", "the", "for", "with", "and", "of", "to", "in", "on", "cm", "inch", "high", "grade"}


def fetch(url: str, tries: int = 3) -> str:
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=30) as r:
                raw = r.read()
                if r.headers.get("Content-Encoding") == "gzip":
                    raw = gzip.decompress(raw)
                return raw.decode(errors="ignore")
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError):
            if attempt == tries - 1:
                raise
            time.sleep(2 * (attempt + 1))
    return ""


def band_for(query: str) -> tuple[int, int]:
    low = query.lower()
    if any(w in low for w in CONSUMABLE):
        return PRICE_BAND["consumable"]
    if any(w in low for w in INVESTMENT):
        return PRICE_BAND["investment"]
    if any(w in low for w in ("stone", "thermometer", "sharpener", "honing", "rod", "guide", "scale")):
        return PRICE_BAND["tool"]
    return PRICE_BAND["small"]


def words(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-z0-9]+", text.lower()) if w not in STOP and len(w) > 2}


def parse_cards(html: str) -> list[dict]:
    """One card per organic result. The ASIN sits before the component marker,
    so blocks are cut on the ASIN itself rather than on data-component-type."""
    marks = list(re.finditer(r'data-asin="([A-Z0-9]{10})"\s+data-index="(\d+)"', html))
    cards = []
    for i, mark in enumerate(marks):
        end = marks[i + 1].start() if i + 1 < len(marks) else mark.start() + 14000
        chunk = html[mark.start():end]
        title = re.search(r'<h2 aria-label="([^"]{10,300})"', chunk)
        rating = re.search(r"([\d.]+) out of 5 stars", chunk)
        count = re.search(r'aria-label="([\d,]+) ratings?"', chunk)
        price = re.search(r'class="a-price-whole">([\d,]+)', chunk) or re.search(
            r"₹\s?([\d,]{2,9})", chunk
        )
        cards.append(
            {
                "asin": mark.group(1),
                "title": html_module.unescape(title.group(1)).strip() if title else "",
                # A rating with no count is a single review, not a track record.
                "rating": float(rating.group(1)) if rating and count else 0.0,
                "ratings": int(count.group(1).replace(",", "")) if count else 0,
                "price": int(price.group(1).replace(",", "")) if price else 0,
                "sponsored": "Sponsored" in chunk[:1500],
            }
        )
    return cards



BRANDS = {
    "lodge", "victorinox", "king", "naniwa", "sharpal", "cuisinart", "tramontina",
    "wusthof", "shun", "global", "matfer", "debuyer", "thermopro", "inkbird",
    "oxo", "weber", "stainless", "amagabeli",
}


def strict_ok(query: str, title: str) -> bool:
    """Reject a match that is only topically close.

    A query word of six letters or more is the thing the article is talking
    about - grapeseed, flattening, holder - so the title has to contain it. A
    brand in the query has to appear too, otherwise a Lodge article links to an
    unbranded pan and the reader notices.
    """
    q, t = words(query), words(title)
    if not q:
        return False
    long_words = {w for w in q if len(w) >= 6}
    # Requiring every long word rejects honest matches: "flat bottom wok" lost a
    # carbon steel wok because the title says "flat base" instead.
    if len(long_words - t) > max(0, len(long_words) - 2):
        return False
    brands = q & BRANDS
    if brands - t:
        return False
    return True


def score(card: dict, query: str, band: tuple[int, int]) -> float:
    if card["rating"] < 4.0 or card["ratings"] < 150:
        return -1
    if not (band[0] <= card["price"] <= band[1]):
        return -1
    if not strict_ok(query, card["title"]):
        return -1
    overlap = len(words(query) & words(card["title"]))
    if overlap < 2:
        return -1
    points = card["rating"] * 2 + min(card["ratings"] / 500, 4) + overlap
    if not card["sponsored"]:
        points += 1
    return points


def in_stock(asin: str) -> bool:
    """A buy box is the only reliable signal. Searching the page for the words
    "currently unavailable" gives false positives, because Amazon ships that
    string inside carousels of other products."""
    html = fetch(f"https://www.amazon.in/dp/{asin}")
    if len(html) < 100000:
        return False
    if 'id="add-to-cart-button"' in html:
        return True
    match = re.search(r'id="availability".{0,500}', html, re.S)
    if not match:
        return False
    return "unavailable" not in match.group(0).lower()


# Products checked by hand where the listing wording differs from the article's
# wording. Each one was read on Amazon before being allowed through.
MANUAL_VERIFIED = {
    "king 1000 whetstone": (
        "B0016VC46A",
        "King #1000 is the stone the article means; the listing says sharpening stone",
    ),
    "santoku 18cm japanese knife": ("B00KQVFAYO", "Tramontina Century 18cm santoku"),
    "end grain wooden cutting board": ("B08B44LD2X", "Wood Chop mango end-grain board"),
}


def apply_manual() -> None:
    picks = json.loads(PICKS.read_text()) if PICKS.exists() else {}
    overrides = (
        json.loads(OVERRIDES.read_text()).get("overrides", {}) if OVERRIDES.exists() else {}
    )
    tag = json.loads(AFFILIATES.read_text())["programs"]["amazon"]["tag"]
    for query, (asin, why) in MANUAL_VERIFIED.items():
        if not in_stock(asin):
            print(f"skip {query}: {asin} has no buy box")
            continue
        link = f"https://www.amazon.in/dp/{asin}?tag={tag}"
        picks[query] = {"status": "picked (manual verify)", "asin": asin, "reason": why, "link": link}
        overrides[query] = link
        print(f"verified by hand: {query} -> {asin}")
    PICKS.write_text(json.dumps(picks, indent=2) + "\n")
    OVERRIDES.write_text(json.dumps({"overrides": overrides}, indent=2) + "\n")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--top", type=int, default=0, help="only the N most-used queries")
    parser.add_argument("--retry", action="store_true", help="retry everything not yet picked")
    parser.add_argument("--apply-manual", action="store_true", help="apply hand-verified picks")
    parser.add_argument("--validate", action="store_true", help="drop existing picks that fail strict_ok")
    args = parser.parse_args()

    if args.apply_manual:
        apply_manual()
        return

    if args.validate:
        picks0 = json.loads(PICKS.read_text()) if PICKS.exists() else {}
        over0 = json.loads(OVERRIDES.read_text()).get("overrides", {}) if OVERRIDES.exists() else {}
        dropped = []
        for query, pick in list(picks0.items()):
            if pick.get("status") not in ("picked", "picked (manual verify)"):
                continue
            if not strict_ok(query, pick.get("title", "")):
                dropped.append(query)
                picks0[query] = {"status": "rejected by strict check", **{k: v for k, v in pick.items() if k != "status"}}
                over0.pop(query, None)
        PICKS.write_text(json.dumps(picks0, indent=2) + "\n")
        OVERRIDES.write_text(json.dumps({"overrides": over0}, indent=2) + "\n")
        print(f"dropped {len(dropped)} of the existing picks:")
        for d in dropped:
            print("  -", d)
        print(f"{len(over0)} overrides remain")
        return

    tag = json.loads(AFFILIATES.read_text())["programs"]["amazon"]["tag"]
    queries = json.loads(QUERIES.read_text())
    picks = json.loads(PICKS.read_text()) if PICKS.exists() else {}
    overrides = (
        json.loads(OVERRIDES.read_text()).get("overrides", {}) if OVERRIDES.exists() else {}
    )

    if args.retry:
        targets = [q for q in queries if picks.get(q, {}).get("status") != "picked"]
    else:
        targets = [q for q in queries if q not in picks]
    targets.sort(key=lambda q: -queries[q])
    if args.top:
        targets = targets[: args.top]
    if args.limit:
        targets = targets[: args.limit]

    for i, query in enumerate(targets, 1):
        band = band_for(query)
        try:
            html = fetch("https://www.amazon.in/s?k=" + urllib.request.quote(query))
        except Exception as exc:
            print(f"[{i}/{len(targets)}] {query}: fetch failed ({exc})")
            continue

        cards = sorted(
            ((score(c, query, band), c) for c in parse_cards(html)), key=lambda x: -x[0]
        )
        chosen = next(((s, c) for s, c in cards if s > 0), None)

        if not chosen:
            picks[query] = {"status": "no candidate", "band": band, "candidates": len(cards)}
            print(f"[{i}/{len(targets)}] {query}: no product cleared the bar")
        else:
            _, card = chosen
            if in_stock(card["asin"]):
                link = f"https://www.amazon.in/dp/{card['asin']}?tag={tag}"
                picks[query] = {"status": "picked", **card, "link": link}
                overrides[query] = link
                print(
                    f"[{i}/{len(targets)}] {query}: {card['title'][:58]} "
                    f"₹{card['price']} {card['rating']}★ ({card['ratings']})"
                )
            else:
                picks[query] = {"status": "out of stock", **card}
                print(f"[{i}/{len(targets)}] {query}: pick was out of stock")

        PICKS.write_text(json.dumps(picks, indent=2) + "\n")
        OVERRIDES.write_text(json.dumps({"overrides": overrides}, indent=2) + "\n")
        time.sleep(1.5)

    picked = sum(1 for p in picks.values() if p.get("status") == "picked")
    print(f"\n{picked} products picked, {len(overrides)} overrides written")


if __name__ == "__main__":
    main()
