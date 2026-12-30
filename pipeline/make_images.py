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

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "content/posts"
OUT = ROOT / "public/images"
POST_OUT = OUT / "posts"
OG_OUT = OUT / "og"

SERIF_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
SANS_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
# Devanagari needs its own face: DejaVu has no glyphs for it.
HI_BOLD = str(Path(__file__).resolve().parent / "fonts/NotoSansDevanagari.ttf")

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
    "yojana": "SARKARI YOJANA",
    "tech": "TECH & DIGITAL",
    "sone-chandi": "SONA CHANDI",
    "templates": "TEMPLATES",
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


GRADIENT = {
    "cast-iron": ((124, 45, 18), (234, 88, 12)),
    "carbon-steel": ((12, 74, 110), (8, 145, 178)),
    "knives": ((76, 29, 149), (124, 58, 237)),
    "buying-guides": ((120, 53, 15), (202, 138, 4)),
    "care-repair": ((20, 83, 45), (22, 163, 74)),
    "stainless-steel": ((30, 41, 59), (100, 116, 139)),
    "techniques": ((131, 24, 67), (225, 29, 72)),
    "yojana": ((13, 40, 70), (28, 96, 134)),
    "sone-chandi": ((74, 45, 6), (196, 138, 26)),
}


# One palette per post, chosen from the slug, so no two neighbouring cards in a
# listing look like the same picture. Each pair runs dark -> brighter in the
# same family, which keeps the white heading readable.
PALETTES = [
    ((12, 34, 24), (28, 122, 74)),      # deep green
    ((20, 30, 60), (58, 96, 190)),      # indigo
    ((58, 14, 20), (176, 42, 52)),      # dark red
    ((66, 32, 6), (214, 122, 30)),      # burnt orange
    ((52, 44, 4), (188, 160, 34)),      # dark gold
    ((10, 44, 48), (22, 128, 128)),     # teal
    ((44, 16, 56), (128, 60, 160)),     # plum
    ((26, 40, 16), (96, 142, 48)),      # olive
    ((60, 20, 44), (186, 54, 112)),     # raspberry
    ((18, 26, 34), (74, 106, 132)),     # slate blue
    ((64, 26, 12), (198, 84, 38)),      # terracotta
    ((16, 36, 44), (36, 118, 142)),     # petrol
]


def palette_for(seed_text: str) -> tuple[tuple[int, int, int], tuple[int, int, int]]:
    """Deterministic per-slug palette: same post, same colours, every build."""
    return PALETTES[sum(ord(c) for c in seed_text) % len(PALETTES)]


def gradient(w: int, h: int, c1, c2) -> Image.Image:
    img = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / max(1, h - 1)
        d.line([(0, y), (w, y)], fill=tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3)))
    return img


def glow(img: Image.Image, cx: int, cy: int, r: int, strength: int = 46) -> None:
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    dl = ImageDraw.Draw(layer)
    steps = 26
    for i in range(steps, 0, -1):
        rr = int(r * i / steps)
        a = int(strength * (1 - i / steps) ** 1.6)
        dl.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(255, 255, 255, a))
    layer = layer.filter(ImageFilter.GaussianBlur(r * 0.16))
    img.paste(Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB"), (0, 0))


def motif(d: ImageDraw.ImageDraw, kind: str, cx: int, cy: int, s: float, col, width: int = 10) -> None:
    """Line-art kitchen motifs, drawn at scale s around (cx, cy)."""
    def pt(x, y):
        return (cx + x * s, cy + y * s)

    if kind == "templates":
        # two overlapping cards: the shape a template pack actually is
        d.rounded_rectangle([*pt(-120, -90), *pt(70, 120)], radius=int(10 * s), outline=col, width=max(2, width - 4))
        d.rounded_rectangle([*pt(-60, -120), *pt(130, 90)], radius=int(10 * s), outline=col, width=max(2, width - 4))
        for k in range(3):
            y = -60 + k * 34
            d.line([*pt(-30, y), *pt(80, y)], fill=col, width=max(2, width - 6))
        return

    if kind == "knives":
        d.polygon([pt(-150, 120), pt(-110, 146), pt(150, -120), pt(126, -150)], fill=col)
        d.polygon([pt(-150, 120), pt(-110, 146), pt(-96, 128), pt(-134, 104)],
                  fill=tuple(min(255, c + 70) for c in col))
        d.polygon([pt(126, -150), pt(150, -120), pt(232, -206), pt(206, -236)],
                  fill=tuple(max(0, c - 30) for c in col))
    elif kind == "cast-iron":
        r = 120
        d.ellipse([pt(-r, -r), pt(r, r)], outline=col, width=width)
        d.ellipse([pt(-r * .74, -r * .74), pt(r * .74, r * .74)], outline=col, width=max(3, width // 2))
        d.line([pt(r * .92, 0), pt(r * 1.95, -34)], fill=col, width=width)
        d.line([pt(r * .92, 0), pt(r * 1.95, 34)], fill=col, width=width)
    elif kind == "carbon-steel":
        d.polygon([pt(-160, -60), pt(160, -60), pt(120, 120), pt(-120, 120)], outline=col, width=width)
        d.line([pt(160, -60), pt(250, -96)], fill=col, width=width)
    elif kind == "buying-guides":
        for i in range(3):
            y = -110 + i * 110
            d.line([pt(-150, y), pt(150, y)], fill=col, width=width)
            d.ellipse([pt(-186, y - 20), pt(-146, y + 20)], outline=col, width=max(3, width // 2))
    elif kind == "care-repair":
        d.ellipse([pt(-110, -150), pt(110, 70)], outline=col, width=width)
        d.polygon([pt(-110, 10), pt(110, 10), pt(0, 170)], outline=col, width=width)
        d.line([pt(-52, -60), pt(-20, -20), pt(56, -110)], fill=col, width=width)
    elif kind == "stainless-steel":
        d.rectangle([pt(-150, -110), pt(150, 120)], outline=col, width=width)
        d.arc([pt(-150, -190), pt(150, -30)], 180, 360, fill=col, width=width)
        d.line([pt(-190, -110), pt(-150, -110)], fill=col, width=width)
        d.line([pt(150, -110), pt(190, -110)], fill=col, width=width)
    elif kind == "tech":
        # phone outline with a tick: the shape this desk writes about
        d.rounded_rectangle([*pt(-100, -165), *pt(100, 165)], radius=int(20 * s), outline=col, width=width)
        d.line([*pt(-34, -138), *pt(34, -138)], fill=col, width=max(3, width // 2))
        d.line([*pt(-46, 10), *pt(-12, 48), *pt(52, -40)], fill=col, width=width)
    else:  # techniques
        d.arc([pt(-120, -120), pt(120, 120)], 200, 340, fill=col, width=width)
        for i, y in enumerate((-150, -60, 30, 120)):
            d.arc([pt(-70 + i * 8, y), pt(70 - i * 8, y + 90)], 200, 340, fill=col, width=max(3, width // 2))


def has_devanagari(text: str) -> bool:
    return any("\u0900" <= ch <= "\u097F" for ch in text)


def title_font(text: str, size: int) -> ImageFont.FreeTypeFont:
    """Devanagari titles get the Noto face; case sizing stays the same."""
    if has_devanagari(text):
        return font(HI_BOLD, size)
    return font(SERIF_BOLD, size)


def make_featured(title: str, category: str, seed: int, w: int = 1200, h: int = 630,
                  add_grain: bool = False, with_title: bool = True,
                  palette: tuple | None = None) -> Image.Image:
    c1, c2 = palette or GRADIENT.get(category, PALETTES[seed % len(PALETTES)])
    img = gradient(w, h, c1, c2)

    # light bloom so the flat gradient has depth
    glow(img, int(w * 0.78), int(h * 0.18), int(h * 0.95), 40)
    glow(img, int(w * 0.12), int(h * 0.95), int(h * 0.75), 22)

    d = ImageDraw.Draw(img)
    ink = (255, 250, 244)
    soft = tuple(int(ink[i] * 0.86 + c2[i] * 0.14) for i in range(3))

    portrait = h > w * 1.1

    if with_title:
        if portrait:
            # tall pins need the art out of the way of the headline
            motif(d, category, int(w * 0.70), int(h * 0.26), h / 630 * 0.52, soft, width=8)
        else:
            motif(d, category, int(w * 0.72), int(h * 0.56), h / 630 * 0.92, soft, width=9)
    else:
        # art-only: motif in a ring, with a seed-varied backdrop so two articles
        # in the same category do not produce identical artwork
        rnd = random.Random(seed)
        cx = int(w * rnd.uniform(0.56, 0.64))
        cy = int(h * rnd.uniform(0.47, 0.53))
        ring = int(h * rnd.uniform(0.30, 0.38))
        faint = tuple(int(soft[i] * 0.40 + c2[i] * 0.60) for i in range(3))
        d.ellipse([cx - ring, cy - ring, cx + ring, cy + ring], outline=faint, width=2)
        if rnd.random() < 0.5:
            d.ellipse([cx - ring - 26, cy - ring - 26, cx + ring + 26, cy + ring + 26],
                      outline=tuple(int(soft[i] * 0.20 + c2[i] * 0.80) for i in range(3)), width=1)
        pattern = rnd.choice(("dots", "arcs", "hatch", "scatter"))
        if pattern == "dots":
            for gx in range(4):
                for gy in range(3):
                    px, py = int(w * (0.05 + gx * 0.045)), int(h * (0.70 + gy * 0.10))
                    d.ellipse([px, py, px + 5, py + 5], fill=faint)
        elif pattern == "arcs":
            for k in range(4):
                r = int(h * (0.30 + k * 0.09))
                d.arc([w - r * 2 - 20, -r, w - 20, r], 90, 180, fill=faint, width=2)
        elif pattern == "hatch":
            for k in range(6):
                d.line([(w * 0.02, h * (0.72 + k * 0.06)), (w * 0.30, h * (0.46 + k * 0.06))],
                       fill=faint, width=1)
        else:
            for _ in range(9):
                px, py = int(w * rnd.uniform(0.02, 0.40)), int(h * rnd.uniform(0.62, 0.96))
                rr = rnd.randint(3, 11)
                d.ellipse([px, py, px + rr, py + rr], fill=faint)
        motif(d, category, cx, cy, h / 630 * rnd.uniform(1.02, 1.18), soft, width=10)

    pad = int(w * 0.062)

    # category pill
    label = CATEGORY_LABEL.get(category, "KITCHEN CRAFT")
    fl = font(SANS_BOLD, 18)
    lw = d.textlength(label, font=fl)
    d.rounded_rectangle([pad, pad, pad + lw + 44, pad + 44], radius=22, fill=(255, 255, 255, 255))
    d.ellipse([pad + 16, pad + 18, pad + 26, pad + 28], fill=c2)
    d.text((pad + 34, pad + 13), label, font=fl, fill=c1)

    if with_title:
        hi = has_devanagari(title)
        base = (84 if hi else 88) if portrait else (62 if hi else 66)
        ft = title_font(title, base if len(title) < 46 else base - 10 if len(title) < 68 else base - 18)
        lines = wrap(d, title, ft, int(w * (0.80 if portrait else 0.60)))[:4]
        y = int(h * 0.60) if portrait else int(h * 0.34)
        for line in lines:
            d.text((pad, y), line, font=ft, fill=ink)
            y += int(ft.size * (1.34 if hi else 1.14))

    if with_title:
        d.line([(pad, h - pad - 30), (pad + 54, h - pad - 30)], fill=ink, width=3)
        d.text((pad + 70, h - pad - 44), "Hone & Season", font=font(SERIF, 24), fill=soft)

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
    for idx, path in enumerate(sorted(POSTS.glob("*.md"))):
        fm = frontmatter(path)
        if fm.get("status") != "published":
            continue
        title = fm.get("title", "").strip()
        if not title:
            continue
        slug = fm.get("slug") or path.stem
        cat = fm.get("category", "")
        seed = sum(ord(c) for c in slug)
        pal = PALETTES[idx % len(PALETTES)]
        art = make_featured(title, cat, seed, with_title=False, palette=pal)
        art.save(POST_OUT / f"{slug}.png", optimize=True)
        make_featured(title, cat, seed, 640, 336, add_grain=False, with_title=False, palette=pal).save(
            POST_OUT / f"{slug}-640.png", optimize=True)
        make_featured(title, cat, seed, palette=pal).save(OG_OUT / f"{slug}.png", optimize=True)
        count += 1
        print(f"  {slug}  ({cat})")

    print(f"Generated {count} featured images + brand assets -> {OUT}")


if __name__ == "__main__":
    sys.exit(main())
