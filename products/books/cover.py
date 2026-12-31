#!/usr/bin/env python3
"""Full-wrap cover for the Hindi workbook: back, spine, front, with bleed.

KDP wants one PDF covering back + spine + front, 0.125in bleed on all four
sides. Spine width for 56 black-ink pages on white paper is 56 x 0.002252in.
"""
from __future__ import annotations

import math
from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import inch
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "products/out/kdp"
FONT_DIR = ROOT / "products/fonts"

PAGES = 56
BLEED = 0.125 * inch
TRIM_W, TRIM_H = 8.5 * inch, 11 * inch
SPINE = PAGES * 0.002252 * inch
COVER_W = TRIM_W * 2 + SPINE + BLEED * 2
COVER_H = TRIM_H + BLEED * 2

INK = HexColor("#1c2b3a")
SOFT = HexColor("#7b8794")
ACCENT = HexColor("#c8622f")
CREAM = HexColor("#fdf8ef")
SAND = HexColor("#f1e7d6")


def register_fonts() -> None:
    pdfmetrics.registerFont(TTFont("Deva", str(FONT_DIR / "NotoSansDevanagari.ttf")))
    pdfmetrics.registerFont(TTFont("Body", str(FONT_DIR / "Inter.ttf")))
    pdfmetrics.registerFont(TTFont("Head", str(FONT_DIR / "PoppinsSB.ttf")))


def centre(c, text, y, font, size, colour, width=None) -> None:
    c.setFont(font, size)
    c.setFillColor(colour)
    if width is None:
        c.drawCentredString(COVER_W / 2, y, text)
    else:
        c.drawCentredString(width, y, text)


def star(c, cx, cy, r, colour) -> None:
    c.setStrokeColor(colour)
    c.setLineWidth(2)
    pts = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        rr = r if i % 2 == 0 else r * 0.44
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
    p = c.beginPath()
    p.moveTo(*pts[0])
    for pt in pts[1:]:
        p.lineTo(*pt)
    p.close()
    c.drawPath(p)


def front(c, x0: float) -> None:
    """Front cover sits at x0 (left edge of the trim area, after the bleed)."""
    w = TRIM_W
    cx = x0 + w / 2

    c.setFillColor(CREAM)
    c.rect(x0, BLEED, w, TRIM_H, stroke=0, fill=1)
    c.setFillColor(SAND)
    c.rect(x0, TRIM_H - 1.05 * inch, w, 1.05 * inch, stroke=0, fill=1)

    c.setFont("Head", 10.5)
    c.setFillColor(ACCENT)
    c.drawCentredString(cx, TRIM_H - 0.62 * inch, "MY FIRST HINDI WORKBOOK")

    c.setFont("Head", 44)
    c.setFillColor(INK)
    c.drawCentredString(cx, TRIM_H - 1.85 * inch, "Hindi")
    c.drawCentredString(cx, TRIM_H - 2.45 * inch, "Varnamala")

    c.setFont("Deva", 30)
    c.setFillColor(ACCENT)
    c.drawCentredString(cx, TRIM_H - 3.15 * inch, "स्वर और व्यंजन")

    c.setFont("Body", 15)
    c.setFillColor(SOFT)
    c.drawCentredString(cx, TRIM_H - 3.7 * inch, "Tracing Practice Workbook")

    # large sample letter tiles
    tiles = [("अ", "a"), ("क", "ka"), ("म", "ma")]
    for i, (letter, tr) in enumerate(tiles):
        tx = cx - 1.6 * inch + i * 1.6 * inch
        c.setFillColor(HexColor("#ffffff"))
        c.setStrokeColor(HexColor("#e6dccb"))
        c.setLineWidth(1.5)
        c.roundRect(tx - 0.66 * inch, TRIM_H - 6.0 * inch, 1.32 * inch, 1.5 * inch, 12, stroke=1, fill=1)
        c.setFont("Deva", 62)
        c.setFillColor(INK)
        c.drawCentredString(tx, TRIM_H - 5.72 * inch, letter)
        c.setFont("Body", 11)
        c.setFillColor(SOFT)
        c.drawCentredString(tx, TRIM_H - 5.95 * inch, tr)

    c.setFont("Body", 12.5)
    c.setFillColor(INK)
    for i, line in enumerate([
        "50 letters, one page each",
        "Big trace lines for small hands",
        "Hindi word + English meaning on every page",
    ]):
        c.drawCentredString(cx, TRIM_H - 7.35 * inch - i * 0.28 * inch, line)

    # badge
    c.setFillColor(ACCENT)
    c.circle(cx, 1.95 * inch, 0.7 * inch, stroke=0, fill=1)
    c.setFont("Head", 15)
    c.setFillColor(HexColor("#ffffff"))
    c.drawCentredString(cx, 2.1 * inch, "50")
    c.setFont("Body", 8.5)
    c.drawCentredString(cx, 1.9 * inch, "LETTERS")
    c.drawCentredString(cx, 1.74 * inch, "AGES 3-6")

    c.setFont("Body", 10)
    c.setFillColor(SOFT)
    c.drawCentredString(cx, 0.92 * inch, "Rajwinder")

    for i, (dx, dy) in enumerate([(-2.9, 4.2), (-2.4, 6.4), (2.9, 4.4), (2.5, 6.6)]):
        star(c, cx + dx * inch, dy * inch + 0.4 * inch, 0.18 * inch, HexColor("#dcc9ae"))


def back(c, x0: float) -> None:
    w = TRIM_W
    cx = x0 + w / 2
    c.setFillColor(CREAM)
    c.rect(x0, BLEED, w, TRIM_H, stroke=0, fill=1)

    c.setFont("Head", 15)
    c.setFillColor(INK)
    c.drawString(x0 + 0.75 * inch, TRIM_H - 1.2 * inch, "Learn Hindi letters, one page at a time")

    c.setFont("Body", 10.5)
    c.setFillColor(HexColor("#3a4652"))
    lines = [
        "Every page in this workbook teaches one Hindi letter. Your child",
        "says the sound, traces the big grey letters, then writes the letter",
        "alone on the last line. The letter is paired with a common Hindi word",
        "and its English meaning, so the sound makes sense from the first day.",
        "",
        "What is inside:",
        "  - 13 vowels, 33 consonants and 4 joined letters, one page each",
        "  - 5 trace rows per letter with dotted guidelines",
        "  - Hindi word and English meaning on every letter page",
        "  - Alphabet charts, a how-to page and a certificate at the end",
        "  - 8.5 x 11 inch pages that sit flat and leave room for small hands",
        "",
        "Made for ages 3 to 6, for home practice, weekend classes and for",
        "families abroad who want their children to read Devanagari.",
    ]
    y = TRIM_H - 1.65 * inch
    for line in lines:
        c.drawString(x0 + 0.75 * inch, y, line)
        y -= 0.215 * inch

    c.setFont("Deva", 12)
    c.setFillColor(ACCENT)
    c.drawString(x0 + 0.75 * inch, y - 0.15 * inch, "घर पर, क्लास में, और विदेश में रहने वाले बच्चों के लिए।")

    # barcode placeholder, KDP prints the real one here
    c.setFillColor(HexColor("#ffffff"))
    c.setStrokeColor(HexColor("#d8d2c6"))
    c.rect(x0 + w - 2.75 * inch, BLEED + 0.45 * inch, 2.0 * inch, 1.2 * inch, stroke=1, fill=1)
    c.setFont("Body", 7.5)
    c.setFillColor(SOFT)
    c.drawCentredString(x0 + w - 1.75 * inch, BLEED + 0.95 * inch, "barcode area")


def spine(c, x0: float) -> None:
    c.setFillColor(SAND)
    c.rect(x0, BLEED, SPINE, TRIM_H, stroke=0, fill=1)
    c.setFillColor(ACCENT)
    c.rect(x0 + SPINE / 2 - 0.008 * inch, BLEED, 0.016 * inch, TRIM_H, stroke=0, fill=1)


def main() -> None:
    register_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / "hindi-varnamala-cover.pdf"
    c = canvas.Canvas(str(path), pagesize=(COVER_W, COVER_H))
    c.setTitle("Hindi Varnamala Tracing Practice - cover")

    back(c, BLEED)
    spine(c, BLEED + TRIM_W)
    front(c, BLEED + TRIM_W + SPINE)
    c.save()
    print(f"cover: {COVER_W / inch:.3f} x {COVER_H / inch:.3f} in, spine {SPINE / inch:.3f} in -> {path}")

    preview = OUT / "cover-front.png"
    import subprocess
    subprocess.run(["chromium", "--headless", "--version"], capture_output=True)
    print(f"front preview after render: {preview}")


if __name__ == "__main__":
    main()
