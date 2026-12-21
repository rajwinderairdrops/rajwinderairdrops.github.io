#!/usr/bin/env python3
"""Generate branded featured images, OG image, logo and favicons.

Run after adding or retitling posts:  python3 pipeline/make_images.py
Images are written to public/images/ and committed, so the site build needs no
image tooling and Cloudflare Pages stays a pure static build.
"""
from __future__ import annotations

import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "content/posts"
OUT = ROOT / "public/images"
POST_OUT = OUT / "posts"
OG_OUT = OUT / "og"

SERIF_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
SANS_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

PAPER = (251, 248, 243)
INK = (23, 19, 15)
MUTED = (109, 98, 89)

CATEGORY_COLOR = {
    "knives": (53, 84, 94),
    "carbon-steel": (74, 79, 87),
    "cast-iron": (43, 38, 34),
    "stainless-steel": (91, 107, 115),
    "buying-guides": (180, 67, 31),
    "care-repair": (122, 82, 48),
    "techniques": (107, 91, 62),
}
CATEGORY_LABEL = {
    "knives": "KNIVES & SHARPENING",
    "carbon-steel": "CARBON STEEL",
    "cast-iron": "CAST IRON",
    "stainless-steel": "STAINLESS & CLAD",
    "buying-guides": "BUYING GUIDE",
    "care-repair": "CARE & REPAIR",
    "techniques": "TECHNIQUES",
}


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def wrap(draw: ImageDraw.ImageDraw, text: str, f: ImageFont.FreeTypeFont, max_w: int) -> list[str]:
    words, lines, cur = text.split(), [], ""
    for w in words:
        trial = f"{cur} {w}".strip()
        if draw.textlength(trial, font=f) <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def grain(img: Image.Image, seed: int, amount: int = 5200, alpha: int = 12) -> None:
    rnd = random.Random(seed)
    px = img.load()
    w, h = img.size
    for _ in range(amount):
        x, y = rnd.randrange(w), rnd.randrange(h)
        r, g, b = px[x, y][:3]
        d = rnd.choice((-alpha, alpha))
        px[x, y] = (max(0, min(255, r + d)), max(0, min(255, g + d)), max(0, min(255, b + d)))


def blade(draw: ImageDraw.ImageDraw, cx: int, cy: int, scale: float, color: tuple[int, int, int]) -> None:
    """Stylised knife: tapered blade with a spine and a short handle."""
    def p(x, y):
        return (cx + x * scale, cy + y * scale)

    # blade body (tip at lower-left, spine along the top edge)
    draw.polygon(
        [p(-250, 250), p(-190, 292), p(150, -120), p(120, -170)],
        fill=color,
    )
    # bright edge line along the cutting side
    draw.polygon(
        [p(-250, 250), p(-190, 292), p(140, -132), p(128, -150)],
        fill=tuple(min(255, c + 58) for c in color),
    )
    # handle
    draw.polygon(
        [p(120, -170), p(150, -120), p(268, -238), p(238, -288)],
        fill=tuple(max(0, c - 26) for c in color),
    )
    # bolster gap
    draw.polygon([p(132, -158), p(146, -132), p(160, -146), p(146, -172)], fill=PAPER)


def make_featured(title: str, category: str, seed: int, w: int = 1200, h: int = 630, add_grain: bool = True, with_title: bool = True) -> Image.Image:
    img = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(img)
    accent = CATEGORY_COLOR.get(category, (180, 67, 31))

    # soft tinted arc in the top-right
    for i in range(70, 0, -1):
        r = int(w * 0.52 * (i / 70))
        col = tuple(int(PAPER[c] + (accent[c] - PAPER[c]) * 0.05) for c in range(3))
        d.ellipse([w - r - 40, -r + 40, w + r - 40, r + 40], fill=col)

    if with_title:
        blade(d, int(w * 0.845), int(h * 0.52), h / 630 * 1.0, accent)
    else:
        # art-only composition: larger motif, centred, with a hairline ring
        ring = int(h * 0.42)
        d.ellipse([int(w * 0.60) - ring, int(h * 0.5) - ring, int(w * 0.60) + ring, int(h * 0.5) + ring],
                  outline=tuple(min(255, c + 30) for c in accent), width=2)
        blade(d, int(w * 0.60), int(h * 0.50), h / 630 * 1.75, accent)

    pad = int(w * 0.062)
    # category label
    fl = font(SANS_BOLD, 19)
    d.text((pad, pad + 4), CATEGORY_LABEL.get(category, "KITCHEN CRAFT"), font=fl, fill=accent)

    if with_title:
        ft = font(SERIF_BOLD, 62 if len(title) < 58 else 54)
        lines = wrap(d, title, ft, int(w * 0.62))[:4]
        y = int(h * 0.30)
        for line in lines:
            d.text((pad, y), line, font=ft, fill=INK)
            y += int(ft.size * 1.18)

    # rule + wordmark
    d.line([(pad, h - pad - 46), (pad + 64, h - pad - 46)], fill=accent, width=3)
    fw = font(SERIF, 26)
    d.text((pad + 80, h - pad - 60), "Hone & Season", font=fw, fill=MUTED)

    if add_grain:
        grain(img, seed)
    return img


def make_default_og(w: int = 1200, h: int = 630) -> Image.Image:
    img = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(img)
    accent = (180, 67, 31)
    for i in range(80, 0, -1):
        r = int(w * 0.55 * (i / 80))
        col = tuple(int(PAPER[c] + (accent[c] - PAPER[c]) * 0.04) for c in range(3))
        d.ellipse([w - r - 60, -r + 60, w + r - 60, r + 60], fill=col)
    blade(d, int(w * 0.84), int(h * 0.54), 1.0, accent)

    pad = 74
    d.text((pad, pad), "SOURCE-BACKED KITCHEN CRAFT", font=font(SANS_BOLD, 20), fill=accent)
    ft = font(SERIF_BOLD, 78)
    d.text((pad, 190), "Hone & Season", font=ft, fill=INK)
    fs = font(SERIF, 34)
    d.text((pad, 300), "Sharper knives. Better pans.", font=fs, fill=(58, 51, 44))
    d.text((pad, 348), "Cooking that lasts.", font=fs, fill=(58, 51, 44))
    d.line([(pad, h - 120), (pad + 70, h - 120)], fill=accent, width=3)
    d.text((pad + 88, h - 136), "honeandseason.com", font=font(SANS, 26), fill=MUTED)
    grain(img, 7)
    return img


def make_logo(size: int = 512) -> Image.Image:
    """Rounded-square badge: diagonal blade stroke, accent arc, accent spark."""
    img = Image.new("RGB", (size, size), INK)
    d = ImageDraw.Draw(img)
    s = size / 40
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(10 * s), fill=INK)

    # blade: thick diagonal stroke with rounded caps
    d.line([(11 * s, 29 * s), (24 * s, 16 * s)], fill=PAPER, width=int(3.6 * s))
    for cx, cy in ((11 * s, 29 * s), (24 * s, 16 * s)):
        r = 1.8 * s
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=PAPER)

    # spark
    r = 3.1 * s
    d.ellipse([28 * s - r, 12 * s - r, 28 * s + r, 12 * s + r], fill=(226, 112, 63))
    return img


def frontmatter(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---"):
        return {}
    end = text.find("\n---", 3)
    block = text[3:end]
    out: dict = {}
    key = None
    for line in block.splitlines():
        if not line.strip():
            continue
        if line.startswith("  - "):
            out.setdefault(key, [])
            if isinstance(out[key], list):
                out[key].append(line[4:].strip().strip('"'))
            continue
        if ":" in line and not line.startswith(" "):
            k, v = line.split(":", 1)
            key = k.strip()
            v = v.strip().strip('"')
            out[key] = v
    return out


def main() -> None:
    POST_OUT.mkdir(parents=True, exist_ok=True)
    OG_OUT.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)

    make_default_og().save(OUT / "og-default.png", optimize=True)
    logo = make_logo(512)
    logo.save(OUT / "logo.png", optimize=True)
    logo.resize((180, 180), Image.LANCZOS).save(OUT / "apple-touch-icon.png", optimize=True)
    logo.resize((32, 32), Image.LANCZOS).save(OUT / "favicon-32.png", optimize=True)

    count = 0
    for path in sorted(POSTS.glob("*.md")):
        fm = frontmatter(path)
        if fm.get("status") != "published":
            continue
        title = fm.get("title", "").strip()
        if not title:
            continue
        slug = fm.get("slug") or path.stem
        cat = fm.get("category", "")
        seed = sum(ord(c) for c in slug)
        art = make_featured(title, cat, seed, with_title=False)
        art.save(POST_OUT / f"{slug}.png", optimize=True)
        make_featured(title, cat, seed, 640, 336, add_grain=False, with_title=False).save(
            POST_OUT / f"{slug}-640.png", optimize=True)
        make_featured(title, cat, seed).save(OG_OUT / f"{slug}.png", optimize=True)
        count += 1
        print(f"  {slug}  ({cat})")

    print(f"Generated {count} featured images + brand assets -> {OUT}")


if __name__ == "__main__":
    sys.exit(main())
