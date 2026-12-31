#!/usr/bin/env python3
"""Interior for the Punjabi Gurmukhi tracing workbook, same layout as Hindi.

Painti has 35 letters. ਙ and ਞ only appear with a bindi (ਂ) in ordinary
words, so they are left for a later book; the six extra letters (navin) are
included, which gives 39 tracing pages.
"""
from __future__ import annotations

import sys
from pathlib import Path

from reportlab.lib.pagesizes import inch
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

import hindi_varnamala as base

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "products/out/kdp"
FONT_DIR = ROOT / "products/fonts"

LETTERS = [
    ("ੳ", "ūṛa", "ਉੱਲੂ", "ullū", "owl"),
    ("ਅ", "aiṛa", "ਅਨਾਰ", "anār", "pomegranate"),
    ("ੲ", "īṛi", "ਇਮਲੀ", "imlī", "tamarind"),
    ("ਸ", "sassa", "ਸੇਬ", "seb", "apple"),
    ("ਹ", "haha", "ਹਾਥੀ", "hāthī", "elephant"),
    ("ਕ", "kakka", "ਕਮਲ", "kamal", "lotus"),
    ("ਖ", "khakha", "ਖਰਗੋਸ਼", "khargosh", "rabbit"),
    ("ਗ", "gagga", "ਗਮਲਾ", "gamlā", "flower pot"),
    ("ਘ", "ghagga", "ਘਰ", "ghar", "house"),
    ("ਚ", "chachcha", "ਚੰਨ", "chann", "moon"),
    ("ਛ", "chhachha", "ਛੱਤਰੀ", "chhatrī", "umbrella"),
    ("ਜ", "jajja", "ਜਹਾਜ਼", "jahāz", "ship"),
    ("ਝ", "jhajja", "ਝੰਡਾ", "jhandā", "flag"),
    ("ਟ", "tainka", "ਟਮਾਟਰ", "tamāṭar", "tomato"),
    ("ਠ", "thatha", "ਠੇਲਾ", "ṭhelā", "handcart"),
    ("ਡ", "dadda", "ਡੱਬਾ", "ḍabbā", "box"),
    ("ਢ", "dhadha", "ਢੋਲ", "ḍhol", "drum"),
    ("ਣ", "nana", "ਹਿਰਨ", "hiran", "deer"),
    ("ਤ", "tatta", "ਤਾਰਾ", "tārā", "star"),
    ("ਥ", "thatha", "ਥਾਲੀ", "thālī", "plate"),
    ("ਦ", "dadda", "ਦਰਵਾਜ਼ਾ", "darvāzā", "door"),
    ("ਧ", "dhadda", "ਧਨੁਸ਼", "dhanush", "bow"),
    ("ਨ", "nanna", "ਨੱਕ", "nakk", "nose"),
    ("ਪ", "pappa", "ਪੰਛੀ", "panchhī", "bird"),
    ("ਫ", "phappha", "ਫੁੱਲ", "phull", "flower"),
    ("ਬ", "babba", "ਬੱਕਰੀ", "bakrī", "goat"),
    ("ਭ", "bhabba", "ਭਾਲੂ", "bhālū", "bear"),
    ("ਮ", "mamma", "ਮੱਛੀ", "machhī", "fish"),
    ("ਯ", "yayya", "ਯਾਤਰਾ", "yātrā", "journey"),
    ("ਰ", "rara", "ਰੋਟੀ", "roṭī", "bread"),
    ("ਲ", "lalla", "ਲੱਡੂ", "laḍḍū", "sweet"),
    ("ਵ", "vavva", "ਵਣ", "van", "forest"),
    ("ੜ", "ṛaṛa", "ਪਹਾੜ", "pahāṛ", "mountain"),
    ("ਸ਼", "shasha", "ਸ਼ੇਰ", "sher", "lion"),
    ("ਖ਼", "khakha pair", "ਖ਼ਰਬੂਜ਼ਾ", "kharbūzā", "melon"),
    ("ਗ਼", "gagga pair", "ਗ਼ਲਤ", "ghalat", "wrong"),
    ("ਜ਼", "jajja pair", "ਜ਼ੇਬਰਾ", "zebrā", "zebra"),
    ("ਫ਼", "phappha pair", "ਫ਼ਲ", "phal", "fruit"),
    ("ਲ਼", "lalla pair", "ਲ਼ਾਹੌਰ", "Lāhaur", "Lahore"),
]


def register_fonts() -> None:
    base.register_fonts()
    pdfmetrics.registerFont(TTFont("Gur", str(FONT_DIR / "NotoSansGurmukhi.ttf")))


def title_page(c) -> None:
    c.setFillColor(base.ACCENT)
    c.setFont("Head", 11)
    c.drawCentredString(base.W / 2, base.H - 2.1 * inch, "MY FIRST PUNJABI WORKBOOK")
    c.setFillColor(base.INK)
    c.setFont("Head", 34)
    c.drawCentredString(base.W / 2, base.H - 3.1 * inch, "Punjabi Painti")
    c.setFont("Head", 26)
    c.drawCentredString(base.W / 2, base.H - 3.7 * inch, "Tracing Practice")
    c.setFillColor(base.SOFT)
    c.setFont("Gur", 22)
    c.drawCentredString(base.W / 2, base.H - 4.5 * inch, "ਪੈਂਤੀ ਅੱਖਰ ਲਿਖਣਾ ਸਿੱਖੋ")
    c.setFont("Body", 12)
    c.drawCentredString(base.W / 2, base.H - 5.0 * inch,
                        "39 letters  ·  big trace lines  ·  Punjabi words with English meanings")
    for i, s in enumerate(["star", "sun", "flower"]):
        base.shape(c, s, base.W / 2 + (i - 1) * 1.5 * inch, base.H - 6.2 * inch, 0.45 * inch)
    c.setFillColor(base.INK)
    c.setFont("Head", 12)
    c.drawCentredString(base.W / 2, 2.3 * inch, "Ages 3 to 6")
    c.setFont("Body", 10)
    c.setFillColor(base.SOFT)
    c.drawCentredString(base.W / 2, 1.9 * inch, "Name  ______________________________")


def chart_page(c, entries, heading: str, sub: str) -> None:
    c.setFillColor(base.INK)
    c.setFont("Head", 18)
    c.drawString(base.LEFT, base.H - base.TOP - 0.4 * inch, heading)
    c.setFillColor(base.SOFT)
    c.setFont("Gur", 14)
    c.drawString(base.LEFT, base.H - base.TOP - 0.75 * inch, sub)
    cols = 5
    cell_w = (base.W - base.LEFT - base.RIGHT) / cols
    cell_h = 1.0 * inch
    y0 = base.H - base.TOP - 1.35 * inch
    for i, entry in enumerate(entries):
        r, col = divmod(i, cols)
        x = base.LEFT + col * cell_w
        y = y0 - r * cell_h
        c.setFillColor(base.HexColor("#ffffff"))
        c.setStrokeColor(base.HexColor("#e6e1d8"))
        c.roundRect(x + 0.03 * inch, y - cell_h + 0.1 * inch,
                    cell_w - 0.06 * inch, cell_h - 0.12 * inch, 6, stroke=1, fill=1)
        c.setFillColor(base.INK)
        c.setFont("Gur", 26)
        c.drawCentredString(x + cell_w / 2, y - 0.52 * inch, entry[0])
        c.setFillColor(base.SOFT)
        c.setFont("Body", 8.5)
        c.drawCentredString(x + cell_w / 2, y - 0.78 * inch, entry[1])


SHAPES_PB = [
    ("circle", "Circle", "ਗੋਲ"),
    ("star", "Star", "ਤਾਰਾ"),
    ("heart", "Heart", "ਦਿਲ"),
    ("sun", "Sun", "ਸੂਰਜ"),
    ("house", "House", "ਘਰ"),
    ("tree", "Tree", "ਰੁੱਖ"),
    ("fish", "Fish", "ਮੱਛੀ"),
    ("flower", "Flower", "ਫੁੱਲ"),
    ("cloud", "Cloud", "ਬੱਦਲ"),
    ("balloon", "Balloon", "ਗੁਬਾਰਾ"),
    ("star", "Star", "ਤਾਰਾ"),
    ("circle", "Circle", "ਗੋਲ"),
]


def shape_page_pb(c, kind: str, name_en: str, name_pb: str, idx: int) -> None:
    base.page_header(c, "SHAPES", f"Shape {idx}")
    c.setFillColor(base.INK)
    c.setFont("Head", 22)
    c.drawString(base.LEFT, base.H - base.TOP - 0.75 * inch, name_en)
    c.setFillColor(base.SOFT)
    c.setFont("Gur", 16)
    c.drawString(base.LEFT, base.H - base.TOP - 1.05 * inch, name_pb)
    base.shape(c, kind, base.W / 2, base.H - base.TOP - 3.3 * inch, 1.25 * inch)
    c.setFillColor(base.SOFT)
    c.setFont("Body", 10)
    c.drawString(base.LEFT, base.BOTTOM + 1.75 * inch, "Trace the word, then colour the shape")
    y = base.BOTTOM + 1.2 * inch
    for _ in range(2):
        base.guides(c, base.LEFT, base.W - base.RIGHT, y)
        c.setFont("Head", 30)
        c.setFillColor(base.TRACE)
        for i in range(3):
            c.drawString(base.LEFT + i * 2.2 * inch, y + 0.02 * inch, name_en)
        y -= 0.9 * inch


def revision_page_pb(c, entries, idx: int, total: int) -> None:
    base.page_header(c, "REVISION", f"Practice {idx} of {total}")
    c.setFillColor(base.INK)
    c.setFont("Head", 16)
    c.drawString(base.LEFT, base.H - base.TOP - 0.7 * inch, "Read the letter, then write it in the empty rows")
    c.setFillColor(base.SOFT)
    c.setFont("Gur", 13)
    c.drawString(base.LEFT, base.H - base.TOP - 1.0 * inch, "ਅੱਖਰ ਪੜ੍ਹੋ ਅਤੇ ਖਾਲੀ ਲਾਈਨਾਂ ਵਿੱਚ ਲਿਖੋ")
    y = base.H - base.TOP - 1.9 * inch
    for entry in entries:
        c.setFillColor(base.INK)
        c.setFont("Gur", 40)
        c.drawString(base.LEFT, y, entry[0])
        c.setFillColor(base.SOFT)
        c.setFont("Body", 11)
        c.drawString(base.LEFT + 0.95 * inch, y + 0.1 * inch, entry[1])
        base.guides(c, base.LEFT + 1.5 * inch, base.W - base.RIGHT, y + 0.05 * inch)
        y -= 1.05 * inch


def words_page_pb(c, idx: int) -> None:
    base.page_header(c, "MY OWN WORDS", f"Page {idx}")
    c.setFillColor(base.INK)
    c.setFont("Head", 18)
    c.drawString(base.LEFT, base.H - base.TOP - 0.7 * inch, "Write words you have learned")
    c.setFillColor(base.SOFT)
    c.setFont("Gur", 13)
    c.drawString(base.LEFT, base.H - base.TOP - 1.0 * inch, "ਜੋ ਸ਼ਬਦ ਸਿੱਖੇ ਹਨ, ਉਹ ਇੱਥੇ ਲਿਖੋ")
    y = base.H - base.TOP - 1.9 * inch
    for i in range(12):
        base.guides(c, base.LEFT, base.W - base.RIGHT, y)
        c.setFillColor(base.HexColor("#b9c0c7"))
        c.setFont("Body", 9)
        c.drawString(base.LEFT, y - 0.2 * inch, str(i + 1))
        y -= 0.68 * inch


def build_interior(path: Path, extended: bool = False) -> int:
    c = canvas.Canvas(str(path), pagesize=(base.W, base.H))
    c.setTitle("Punjabi Painti Tracing Practice")
    title_page(c)
    c.showPage()
    base.how_to_page(c)
    c.showPage()
    chart_page(c, LETTERS[:20], "Painti  ·  Letters (1 of 2)", "ੳ ਤੋਂ ਨ ਤੱਕ")
    c.showPage()
    chart_page(c, LETTERS[20:], "Painti  ·  Letters (2 of 2)", "ਪ ਤੋਂ ਲ਼ ਤੱਕ")
    c.showPage()
    for i, entry in enumerate(LETTERS, start=1):
        base.letter_page(c, entry, i, len(LETTERS), "Letter", font="Gur",
                         header="PUNJABI PAINTI", caption="·  ਆਕ੍ਰਿਤੀ ਰੰਗੋ",
                         caption_font="Gur")
        c.showPage()

    if extended:
        for n in range(1, 21):
            base.number_page(c, n, n)
            c.showPage()
        for i, (kind, en, pb) in enumerate(SHAPES_PB, start=1):
            shape_page_pb(c, kind, en, pb, i)
            c.showPage()
        for i in range(10):
            revision_page_pb(c, LETTERS[i * 4:(i + 1) * 4], i + 1, 10)
            c.showPage()
        for i in range(4):
            words_page_pb(c, i + 1)
            c.showPage()

    base.certificate_page(c)
    c.showPage()
    c.save()
    return c.getPageNumber()


def main() -> None:
    register_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    extended = "--extended" in sys.argv
    name = "punjabi-painti-extended-interior.pdf" if extended else "punjabi-painti-interior.pdf"
    pages = build_interior(OUT / name, extended=extended)
    print(f"interior: {pages - 1} pages -> {OUT / name}")


if __name__ == "__main__":
    main()
