#!/usr/bin/env python3
"""Full-wrap KDP covers: back, spine and front in one PDF, 0.125in bleed.

Usage: python3 cover.py [hindi|hindi-extended|punjabi]

Spine width for black ink on white paper is pages x 0.002252in, so the spine
follows the page count of the interior that ships with each title.
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import inch
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "products/out/kdp"
FONT_DIR = ROOT / "products/fonts"

BLEED = 0.125 * inch
TRIM_W, TRIM_H = 8.5 * inch, 11 * inch

INK = HexColor("#1c2b3a")
SOFT = HexColor("#7b8794")
ACCENT = HexColor("#c8622f")
CREAM = HexColor("#fdf8ef")
SAND = HexColor("#f1e7d6")

BOOKS = {
    "hindi": {
        "file": "hindi-varnamala-cover.pdf",
        "pages": 56,
        "script_font": "Deva",
        "series": "MY FIRST HINDI WORKBOOK",
        "title": ["Hindi", "Varnamala"],
        "title_script": "स्वर और व्यंजन",
        "subtitle": "Tracing Practice Workbook",
        "tiles": [("अ", "a"), ("क", "ka"), ("म", "ma")],
        "bullets": ["50 letters, one page each",
                    "Big trace lines for small hands",
                    "Hindi word + English meaning on every page"],
        "badge": ("50", "LETTERS"),
        "back_head": "Learn Hindi letters, one page at a time",
        "back_lines": [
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
        ],
        "back_script": "घर पर, क्लास में, और विदेश में रहने वाले बच्चों के लिए।",
    },
    "hindi-extended": {
        "file": "hindi-varnamala-extended-cover.pdf",
        "pages": 102,
        "script_font": "Deva",
        "series": "MY FIRST HINDI WORKBOOK",
        "title": ["Hindi", "Varnamala"],
        "title_script": "स्वर और व्यंजन",
        "subtitle": "Tracing Practice Workbook",
        "tiles": [("अ", "a"), ("क", "ka"), ("म", "ma")],
        "bullets": ["50 letters, numbers 1-20 and 12 shapes",
                    "Big trace lines for small hands",
                    "102 pages, hardcover edition",
                    "Hindi word + English meaning on every page"],
        "badge": ("102", "PAGES"),
        "back_head": "Letters, numbers and shapes in one workbook",
        "back_lines": [
            "This edition adds numbers 1 to 20 and twelve shape pages to the",
            "Hindi letter course, so a child can count, draw and write from the",
            "same book. Every letter page carries the sound, a trace start, five",
            "dotted rows and a common Hindi word with its English meaning.",
            "",
            "What is inside:",
            "  - 50 letter pages: 13 vowels, 33 consonants and 4 joined letters",
            "  - 20 number pages with counting dots to colour",
            "  - 12 shape pages with the word to trace",
            "  - 10 revision pages and 4 blank pages for words your child learns",
            "  - Alphabet charts, a how-to page and a certificate at the end",
            "",
            "Made for ages 3 to 6, for home practice, weekend classes and for",
            "families abroad who want their children to read Devanagari.",
        ],
        "back_script": "घर पर, क्लास में, और विदेश में रहने वाले बच्चों के लिए।",
    },
    "hindi-100-words": {
        "file": "my-first-100-hindi-words-cover.pdf",
        "pages": 105,
        "script_font": "Deva",
        "series": "MY FIRST HINDI WORKBOOK",
        "title": ["My First 100", "Hindi Words"],
        "title_script": "मेरे पहले १०० शब्द",
        "subtitle": "Read, say and trace, one word a page",
        "tiles": [("माँ", "maa"), ("घर", "ghar"), ("आम", "aam")],
        "bullets": ["100 everyday words, one page each",
                    "Sound in English letters under every word",
                    "Four trace rows and a free row to write",
                    "Devanagari, meaning and tracing in one book"],
        "badge": ("100", "WORDS"),
        "back_head": "One hundred words a child really uses",
        "back_lines": [
            "Every page teaches one word: the Devanagari spelling, the sound",
            "written in English letters, and the meaning. Then four dotted rows",
            "to trace the word, and one empty row to write it alone.",
            "",
            "What is inside:",
            "  - 100 words in nine groups: family, body, food, animals, nature,",
            "    home, school, numbers and colours, doing words",
            "  - The sound written under every word, for parents who read slowly",
            "  - Four trace rows and one free row on every page",
            "  - A short guide to the vowel sounds at the front",
            "  - 8.5 x 11 inch pages that sit flat and leave room for a pencil",
            "",
            "Made for ages 3 to 6, for home practice and for families abroad who",
            "want their children to read and write Hindi before school.",
        ],
        "back_script": "घर पर, क्लास में, और विदेश में रहने वाले बच्चों के लिए।",
    },
    "punjabi-extended": {
        "file": "punjabi-painti-extended-cover.pdf",
        "pages": 90,
        "script_font": "Gur",
        "series": "MY FIRST PUNJABI WORKBOOK",
        "title": ["Punjabi", "Painti"],
        "title_script": "ਪੈਂਤੀ ਅੱਖਰ",
        "subtitle": "Gurmukhi Tracing Practice",
        "tiles": [("ੳ", "ūṛa"), ("ਕ", "kakka"), ("ਮ", "mamma")],
        "bullets": ["39 letters, numbers 1-20 and 12 shapes",
                    "Big trace lines for small hands",
                    "90 pages, hardcover edition",
                    "Punjabi word + English meaning on every page"],
        "badge": ("90", "PAGES"),
        "back_head": "Letters, numbers and shapes in one workbook",
        "back_lines": [
            "This edition adds numbers 1 to 20 and twelve shape pages to the",
            "Gurmukhi letter course, so a child can count, draw and write from",
            "the same book. Every letter page carries the sound, a trace start,",
            "five dotted rows and a common Punjabi word with its English meaning.",
            "",
            "What is inside:",
            "  - 39 letter pages: the 33 paint letters that begin words, plus 6 more",
            "  - 20 number pages with counting dots to colour",
            "  - 12 shape pages with the English word to trace",
            "  - 10 revision pages and 4 blank pages for words your child learns",
            "  - Alphabet charts, a how-to page and a certificate at the end",
            "",
            "Made for ages 3 to 6, for home practice, weekend classes and for",
            "Punjabi families living away from Punjab.",
        ],
        "back_script": "ਘਰ ਬੈਠੇ, ਕਲਾਸ ਵਿੱਚ, ਅਤੇ ਵਿਦੇਸ਼ ਰਹਿੰਦੇ ਬੱਚਿਆਂ ਲਈ।",
    },
    "punjabi": {
        "file": "punjabi-painti-cover.pdf",
        "pages": 44,
        "script_font": "Gur",
        "series": "MY FIRST PUNJABI WORKBOOK",
        "title": ["Punjabi", "Painti"],
        "title_script": "ਪੈਂਤੀ ਅੱਖਰ",
        "subtitle": "Gurmukhi Tracing Practice",
        "tiles": [("ੳ", "ūṛa"), ("ਕ", "kakka"), ("ਮ", "mamma")],
        "bullets": ["39 letters, one page each",
                    "Big trace lines for small hands",
                    "Punjabi word + English meaning on every page"],
        "badge": ("39", "LETTERS"),
        "back_head": "Learn Gurmukhi letters, one page at a time",
        "back_lines": [
            "Every page in this workbook teaches one Gurmukhi letter. Your child",
            "says the sound, traces the big grey letters, then writes the letter",
            "alone on the last line. The letter is paired with a common Punjabi",
            "word and its English meaning, so the sound makes sense from day one.",
            "",
            "What is inside:",
            "  - All 33 paint letters that begin words, plus the 6 extra letters",
            "  - 5 trace rows per letter with dotted guidelines",
            "  - Punjabi word and English meaning on every letter page",
            "  - Alphabet charts, a how-to page and a certificate at the end",
            "  - 8.5 x 11 inch pages that sit flat and leave room for small hands",
            "",
            "Two letters that only appear with a bindi are left out on purpose,",
            "so children meet them later, with spelling rules, not at the start.",
            "",
            "Made for ages 3 to 6, for home practice, weekend classes and for",
            "Punjabi families living away from Punjab.",
        ],
        "back_script": "ਘਰ ਬੈਠੇ, ਕਲਾਸ ਵਿੱਚ, ਅਤੇ ਵਿਦੇਸ਼ ਰਹਿੰਦੇ ਬੱਚਿਆਂ ਲਈ।",
    },
}


def register_fonts() -> None:
    pdfmetrics.registerFont(TTFont("Deva", str(FONT_DIR / "NotoSansDevanagari.ttf")))
    pdfmetrics.registerFont(TTFont("Gur", str(FONT_DIR / "NotoSansGurmukhi.ttf")))
    pdfmetrics.registerFont(TTFont("Body", str(FONT_DIR / "Inter.ttf")))
    pdfmetrics.registerFont(TTFont("Head", str(FONT_DIR / "PoppinsSB.ttf")))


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


def front(c, x0: float, book: dict, cover_h: float) -> None:
    w = TRIM_W
    cx = x0 + w / 2
    script = book["script_font"]

    c.setFillColor(CREAM)
    c.rect(x0 - BLEED, 0, w + BLEED * 2, cover_h, stroke=0, fill=1)
    c.setFillColor(SAND)
    c.rect(x0 - BLEED, TRIM_H - 1.05 * inch, w + BLEED * 2, cover_h, stroke=0, fill=1)

    c.setFont("Head", 10.5)
    c.setFillColor(ACCENT)
    c.drawCentredString(cx, TRIM_H - 0.62 * inch, book["series"])

    c.setFont("Head", 44)
    c.setFillColor(INK)
    c.drawCentredString(cx, TRIM_H - 1.85 * inch, book["title"][0])
    c.drawCentredString(cx, TRIM_H - 2.45 * inch, book["title"][1])

    c.setFont(script, 30)
    c.setFillColor(ACCENT)
    c.drawCentredString(cx, TRIM_H - 3.15 * inch, book["title_script"])

    c.setFont("Body", 15)
    c.setFillColor(SOFT)
    c.drawCentredString(cx, TRIM_H - 3.7 * inch, book["subtitle"])

    for i, (letter, tr) in enumerate(book["tiles"]):
        tx = cx - 1.6 * inch + i * 1.6 * inch
        c.setFillColor(HexColor("#ffffff"))
        c.setStrokeColor(HexColor("#e6dccb"))
        c.setLineWidth(1.5)
        c.roundRect(tx - 0.66 * inch, TRIM_H - 6.0 * inch, 1.32 * inch, 1.5 * inch, 12, stroke=1, fill=1)
        size = 62
        while size > 26 and pdfmetrics.stringWidth(letter, script, size) > 1.12 * inch:
            size -= 2
        c.setFont(script, size)
        c.setFillColor(INK)
        c.drawCentredString(tx, TRIM_H - 5.72 * inch, letter)
        c.setFont("Body", 11)
        c.setFillColor(SOFT)
        c.drawCentredString(tx, TRIM_H - 5.98 * inch, tr)

    c.setFont("Body", 12.5)
    c.setFillColor(INK)
    top = 7.35 if len(book["bullets"]) <= 3 else 7.6
    for i, line in enumerate(book["bullets"]):
        c.drawCentredString(cx, TRIM_H - top * inch - i * 0.28 * inch, line)

    c.setFillColor(ACCENT)
    c.circle(cx, 1.72 * inch, 0.7 * inch, stroke=0, fill=1)
    c.setFont("Head", 15)
    c.setFillColor(HexColor("#ffffff"))
    c.drawCentredString(cx, 1.88 * inch, book["badge"][0])
    c.setFont("Body", 8.5)
    c.drawCentredString(cx, 1.68 * inch, book["badge"][1])
    c.drawCentredString(cx, 1.52 * inch, "AGES 3-6")

    c.setFont("Body", 10)
    c.setFillColor(SOFT)
    c.drawCentredString(cx, 0.62 * inch, "Rajwinder")

    for dx, dy in [(-2.9, 4.2), (-2.4, 6.4), (2.9, 4.4), (2.5, 6.6)]:
        star(c, cx + dx * inch, dy * inch + 0.4 * inch, 0.18 * inch, HexColor("#dcc9ae"))


def back(c, x0: float, book: dict, cover_h: float) -> None:
    w = TRIM_W
    c.setFillColor(CREAM)
    c.rect(x0 - BLEED, 0, w + BLEED * 2, cover_h, stroke=0, fill=1)

    c.setFont("Head", 15)
    c.setFillColor(INK)
    c.drawString(x0 + 0.75 * inch, TRIM_H - 1.2 * inch, book["back_head"])

    c.setFont("Body", 10.5)
    c.setFillColor(HexColor("#3a4652"))
    y = TRIM_H - 1.65 * inch
    for line in book["back_lines"]:
        c.drawString(x0 + 0.75 * inch, y, line)
        y -= 0.215 * inch

    c.setFont(book["script_font"], 12)
    c.setFillColor(ACCENT)
    c.drawString(x0 + 0.75 * inch, y - 0.15 * inch, book["back_script"])

    c.setFillColor(HexColor("#ffffff"))
    c.setStrokeColor(HexColor("#d8d2c6"))
    c.rect(x0 + w - 2.75 * inch, BLEED + 0.45 * inch, 2.0 * inch, 1.2 * inch, stroke=1, fill=1)
    c.setFont("Body", 7.5)
    c.setFillColor(SOFT)
    c.drawCentredString(x0 + w - 1.75 * inch, BLEED + 0.95 * inch, "barcode area")


def spine_band(c, x0: float, spine_w: float, cover_h: float) -> None:
    c.setFillColor(SAND)
    c.rect(x0, 0, spine_w, cover_h, stroke=0, fill=1)
    c.setFillColor(ACCENT)
    c.rect(x0 + spine_w / 2 - 0.008 * inch, 0, 0.016 * inch, cover_h, stroke=0, fill=1)


def build(key: str) -> Path:
    book = BOOKS[key]
    spine_w = book["pages"] * 0.002252 * inch
    cover_w = TRIM_W * 2 + spine_w + BLEED * 2
    cover_h = TRIM_H + BLEED * 2
    path = OUT / book["file"]
    c = canvas.Canvas(str(path), pagesize=(cover_w, cover_h))
    c.setTitle(f"{book['title'][0]} {book['title'][1]} - cover")
    c.setFillColor(CREAM)
    c.rect(0, 0, cover_w, cover_h, stroke=0, fill=1)
    back(c, BLEED, book, cover_h)
    spine_band(c, BLEED + TRIM_W, spine_w, cover_h)
    front(c, BLEED + TRIM_W + spine_w, book, cover_h)
    c.save()
    print(f"{key}: {cover_w / inch:.3f} x {cover_h / inch:.3f} in, "
          f"spine {spine_w / inch:.3f} in ({book['pages']} pages) -> {path}")
    return path


def main() -> None:
    register_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    for key in sys.argv[1:] or list(BOOKS):
        build(key)


if __name__ == "__main__":
    main()
