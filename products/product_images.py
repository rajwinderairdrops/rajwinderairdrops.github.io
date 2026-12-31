#!/usr/bin/env python3
"""Shop images for the Payhip listings, 1200 x 1200 px.

Each image is a cream card with the product name, the price badge and the
rendered design sheets laid out like paper on a desk.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent
PREVIEW = ROOT / "out/preview"
OUT = ROOT / "out/shop"
FONTS = ROOT / "fonts"

SIZE = 1200
CREAM = (253, 248, 239)
SAND = (241, 231, 214)
INK = (28, 43, 58)
SOFT = (123, 135, 148)
ACCENT = (200, 98, 47)
WHITE = (255, 255, 255)

PRODUCTS = [
    {
        "slug": "bundle",
        "title": "Complete Print Pack",
        "subtitle": "6 designs · 8 files",
        "price": "299",
        "cards": ["resume-modern", "wedding-invite", "birthday-invite",
                  "shop-price-list", "tuition-poster", "instagram-post"],
        "layout": "grid",
    },
    {
        "slug": "new-year-pack",
        "title": "New Year 2027 Greeting Pack",
        "subtitle": "A5 card + social post",
        "price": "49",
        "cards": ["new-year-card", "new-year-post"],
        "layout": "row",
    },
    {
        "slug": "resume-pack",
        "title": "Resume and Cover Letter",
        "subtitle": "2 CV layouts + 1 letter",
        "price": "99",
        "cards": ["resume-modern", "resume-classic", "cover-letter"],
        "layout": "row",
    },
    {
        "slug": "shaadi-card",
        "title": "Shaadi Card",
        "subtitle": "A5 printable invitation",
        "price": "79",
        "cards": ["wedding-invite"],
        "layout": "single",
    },
    {
        "slug": "birthday-invite",
        "title": "Birthday Invitation",
        "subtitle": "Print at home in 2 minutes",
        "price": "59",
        "cards": ["birthday-invite"],
        "layout": "single",
    },
    {
        "slug": "shop-price-list",
        "title": "Shop Price List Board",
        "subtitle": "A4 rate card for your counter",
        "price": "79",
        "cards": ["shop-price-list"],
        "layout": "single",
    },
    {
        "slug": "tuition-poster",
        "title": "Tuition Class Poster",
        "subtitle": "A4 admission flyer",
        "price": "59",
        "cards": ["tuition-poster"],
        "layout": "single",
    },
    {
        "slug": "instagram-post",
        "title": "Instagram Sale Post",
        "subtitle": "1080 x 1080, ready to post",
        "price": "59",
        "cards": ["instagram-post"],
        "layout": "single",
    },
]


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONTS / name), size)


def shadowed(card: Image.Image, radius: int = 10) -> Image.Image:
    pad = 26
    base = Image.new("RGBA", (card.width + pad * 2, card.height + pad * 2), (0, 0, 0, 0))
    shade = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(shade)
    d.rounded_rectangle([pad, pad + 10, pad + card.width, pad + card.height + 10],
                        radius=radius, fill=(90, 78, 62, 90))
    shade = shade.filter(ImageFilter.GaussianBlur(9))
    base.alpha_composite(shade)
    mask = Image.new("L", (card.width, card.height), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, card.width - 1, card.height - 1],
                                           radius=radius, fill=255)
    base.paste(card, (pad, pad), mask)
    return base


def load(name: str, max_w: int, max_h: int | None = None) -> Image.Image:
    img = Image.open(PREVIEW / f"{name}.png").convert("RGB")
    ratio = max_w / img.width
    if max_h and img.height * ratio > max_h:
        ratio = max_h / img.height
    return img.resize((int(img.width * ratio), int(img.height * ratio)), Image.LANCZOS)


def wrap(draw: ImageDraw.ImageDraw, text: str, f: ImageFont.FreeTypeFont,
         max_w: int) -> list[str]:
    words, lines, line = text.split(), [], ""
    for w in words:
        trial = f"{line} {w}".strip()
        if draw.textlength(trial, font=f) <= max_w:
            line = trial
        else:
            lines.append(line)
            line = w
    if line:
        lines.append(line)
    return lines


def build(p: dict) -> Path:
    img = Image.new("RGB", (SIZE, SIZE), CREAM)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, SIZE, 92], fill=SAND)
    d.text((60, 34), "RAJWINDER DIGITAL", font=font("PoppinsSB.ttf", 22), fill=ACCENT)

    title_f = font("PoppinsSB.ttf", 54)
    sub_f = font("Inter.ttf", 26)
    lines = wrap(d, p["title"], title_f, 760)
    y = 130
    for line in lines:
        d.text((60, y), line, font=title_f, fill=INK)
        y += 66
    d.text((60, y + 6), p["subtitle"], font=sub_f, fill=SOFT)

    badge_r = 88
    bcx, bcy = SIZE - 60 - badge_r, 130 + badge_r
    d.ellipse([bcx - badge_r, bcy - badge_r, bcx + badge_r, bcy + badge_r], fill=ACCENT)
    price_f = font("PoppinsSB.ttf", 54 if len(p["price"]) <= 3 else 44)
    txt = f"₹{p['price']}"
    w = d.textlength(txt, font=price_f)
    d.text((bcx - w / 2, bcy - 36), txt, font=price_f, fill=WHITE)

    cards = p["cards"]
    top, bottom = 300, SIZE - 110
    area_h = bottom - top
    if p["layout"] == "single":
        card = shadowed(load(cards[0], 620, area_h - 30))
        img.paste(card, ((SIZE - card.width) // 2, top + (area_h - card.height) // 2), card)
    elif p["layout"] == "row":
        made = [shadowed(load(c, 350, area_h - 30)) for c in cards]
        gap = 50
        total = sum(c.width for c in made) - gap * (len(made) - 1)
        x = (SIZE - total) // 2
        for c in made:
            img.paste(c, (x, top + (area_h - c.height) // 2), c)
            x += c.width - gap
    else:
        made = [shadowed(load(c, 330, area_h // 2 - 20)) for c in cards]
        cols, gap = 3, 20
        col_w = max(c.width for c in made)
        grid_w = cols * col_w - gap * 2
        x0 = (SIZE - grid_w) // 2
        for i, c in enumerate(made):
            row, col = divmod(i, cols)
            x = x0 + col * (col_w - gap)
            y = top + row * (area_h // 2) + 10
            img.paste(c, (x, y), c)

    foot = font("Inter.ttf", 22)
    d.text((60, SIZE - 62), "Print at home · A4 and A5 · editable text",
           font=foot, fill=SOFT)

    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{p['slug']}.png"
    img.save(path, "PNG")
    return path


def main() -> None:
    for p in PRODUCTS:
        print(build(p))


if __name__ == "__main__":
    main()
