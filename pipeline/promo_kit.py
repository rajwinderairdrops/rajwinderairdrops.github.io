#!/usr/bin/env python3
"""Build a launch-ready promotion kit for every published article.

For each post this writes:

  promotion/pins/<slug>.png        1000x1500 vertical pin, ready for Pinterest
  promotion/captions/<slug>.md     per-platform copy, hashtags, and link
  promotion/index.md               one table of everything, with links

Nothing here posts anywhere. It produces the assets and the copy, so publishing
is a copy-paste job per platform rather than an hour of writing.
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

import yaml

from make_images import (GRADIENT, SANS, SANS_BOLD, SERIF_BOLD, font, gradient, has_devanagari,
                         motif, title_font, wrap)
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "content/posts"
OUT = ROOT / "promotion"
SITE = "https://rajwinderairdrops.github.io"

TEMPLATES = {
    "pinterest_title": "{title}",
    "pinterest_desc": "{description} Practical, source-backed guide — save it for later.",
    "instagram": "{title}\n\n{hook}\n\nFull guide on the site — link in bio.\n\n{hashtags}",
    "x": "{title}\n\n{hook}\n\n{url}",
    "facebook": "{title}\n\n{hook}\n\nNo fluff, no invented scores — just what works and why: {url}",
    "reddit": "The part people usually get wrong:\n\n{hook}\n\nWrote up the full reasoning here if useful: {url}",
    "quora": "{hook}\n\nI wrote a longer answer covering the failure modes and the fix in detail: {url}",
    "medium": "{title}\n\n{hook}\n\n(This is a short version — the full guide with sources is on my site: {url})",
}

BASE_TAGS = ["kitchen", "cooking", "home cooking", "cast iron", "carbon steel", "knives"]


def first_sentence(text: str) -> str:
    text = text.strip().replace("\n", " ")
    for end in (". ", "! ", "? "):
        if end in text:
            return text.split(end)[0].strip() + end.strip()
    return text[:220]


def hashtags(tags: list[str], limit: int = 8) -> str:
    seen, out = set(), []
    for t in [*tags, *BASE_TAGS]:
        h = "#" + "".join(ch for ch in t.title() if ch.isalnum())
        if len(h) > 3 and h.lower() not in seen:
            seen.add(h.lower())
            out.append(h)
        if len(out) == limit:
            break
    return " ".join(out)


def make_pin(title: str, category: str, seed_text: str) -> Image.Image:
    w, h = 1000, 1500
    c1, c2 = GRADIENT.get(category, GRADIENT["buying-guides"])
    img = gradient(w, h, c1, c2)
    d = ImageDraw.Draw(img)

    cx, cy = int(w * 0.50), int(h * 0.30)
    ring = int(w * 0.28)
    faint = tuple(int(255 - (255 - c) * 0.55) for c in c2)
    d.ellipse([cx - ring, cy - ring, cx + ring, cy + ring], outline=faint, width=3)
    d.ellipse([cx - ring - 34, cy - ring - 34, cx + ring + 34, cy + ring + 34], outline=faint, width=1)
    motif(d, category if category in GRADIENT else "buying-guides", cx, cy, 1.5, (255, 255, 255), width=13)

    # bottom scrim so the title always reads against the gradient
    scrim = Image.new("RGB", (w, h), (0, 0, 0))
    mask = Image.new("L", (w, h), 0)
    md = ImageDraw.Draw(mask)
    for i in range(int(h * 0.42)):
        y = h - int(h * 0.42) + i
        md.line([(0, y), (w, y)], fill=int(120 * (i / (h * 0.42)) ** 1.4))
    img.paste(scrim, (0, 0), mask)
    d = ImageDraw.Draw(img)

    pad = 76
    d.text((pad, 54), "HONE & SEASON", font=font(SANS_BOLD, 26), fill=(255, 255, 255))
    label = category.replace("-", " ").upper() if category else "GUIDE"
    lw = d.textlength(label, font=font(SANS_BOLD, 22))
    d.rounded_rectangle([pad, 108, pad + lw + 40, 152], radius=22, fill=(255, 255, 255))
    d.text((pad + 20, 118), label, font=font(SANS_BOLD, 22), fill=c1)

    tf = title_font(title, 64 if has_devanagari(title) else 70)
    lines = wrap(d, title, tf, w - pad * 2)
    y = 860
    for line in lines[:6]:
        d.text((pad, y), line, font=tf, fill=(255, 255, 255))
        y += int(tf.size * 1.3)

    d.text((pad, h - 108), "rajwinderairdrops.github.io", font=font(SANS_BOLD, 30), fill=(255, 255, 255))
    return img


def main() -> None:
    pins = OUT / "pins"
    caps = OUT / "captions"
    pins.mkdir(parents=True, exist_ok=True)
    caps.mkdir(parents=True, exist_ok=True)

    rows = []
    public_rows = []
    for path in sorted(POSTS.glob("*.md")):
        raw = path.read_text()
        m = raw.split("---")
        fm = yaml.safe_load(m[1])
        if fm.get("status") != "published":
            continue
        slug = fm["slug"]
        body = m[2] if len(m) > 2 else ""
        url = f"{SITE}/{slug}/"
        hook = first_sentence(fm.get("description") or "")
        tags = fm.get("tags") or []

        pin = make_pin(fm["title"], fm.get("category", ""), slug)
        pin.save(pins / f"{slug}.png", "PNG", optimize=True)

        values = {
            "title": fm["title"],
            "description": fm.get("description", ""),
            "hook": hook,
            "url": url,
            "hashtags": hashtags(tags),
        }
        sections = [f"# {fm['title']}\n", f"{url}\n", f"_Category: {fm.get('category','')}_\n"]
        for name, tpl in TEMPLATES.items():
            sections.append(f"## {name.replace('_', ' ').title()}\n\n{tpl.format(**values)}\n")
        sections.append("## Image\n\n```\npromotion/pins/%s.png\n```\n" % slug)
        (caps / f"{slug}.md").write_text("\n".join(sections))
        rows.append((slug, fm["title"], fm.get("category", ""), url))
        public_rows.append((fm["title"], slug, url, fm.get("description", ""), hashtags(tags)))

    index = ["# Promotion kit\n", f"{len(rows)} articles. Pin images in `pins/`, copy in `captions/`.\n",
             "| Article | Category | Pin | Copy | Live |", "|---|---|---|---|---|"]
    for slug, title, cat, url in rows:
        index.append(f"| {title} | {cat} | `pins/{slug}.png` | `captions/{slug}.md` | [open]({url}) |")
    (OUT / "index.md").write_text("\n".join(index) + "\n")

    publish_public(pins, public_rows)

    (OUT / "manifest.json").write_text(json.dumps(
        [{"slug": s, "title": t, "category": c, "url": u} for s, t, c, u in rows], indent=2) + "\n")
    print(f"Promotion kit: {len(rows)} pins + {len(rows)} caption files -> {OUT}")


def publish_public(pins: Path, rows) -> None:
    """Copy pins and refresh the bulk sheet the owner uploads by hand.

    Existing sheet rows are kept as they are: the owner has already sorted those
    into boards, and a regenerated board name would move them.
    """
    import csv

    pub_pins = ROOT / "public/pins"
    pub_pins.mkdir(parents=True, exist_ok=True)
    for png in pins.glob("*.png"):
        target = pub_pins / png.name
        if not target.exists() or target.stat().st_size != png.stat().st_size:
            target.write_bytes(png.read_bytes())

    sheet = ROOT / "public/pinterest-bulk.csv"
    existing = {}
    if sheet.exists():
        with sheet.open(newline="", encoding="utf-8") as fh:
            for row in csv.DictReader(fh):
                existing[row["Link"].split("?")[0]] = row

    media = f"{SITE}/pins/"
    with sheet.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(["Title", "Media URL", "Link", "Description", "Board"])
        for row in existing.values():
            writer.writerow([row["Title"], row["Media URL"], row["Link"], row["Description"], row["Board"]])
        for title, slug, url, desc, tags in rows:
            if url.split("?")[0] in existing:
                continue
            writer.writerow([title, f"{media}{slug}.png",
                             f"{url}?utm_source=pinterest&utm_medium=social",
                             f"{desc} {tags}".strip(), "Kitchen Craft"])
    print(f"Public pins: {len(list(pub_pins.glob('*.png')))} files, sheet {sheet.name}")


if __name__ == "__main__":
    main()
