#!/usr/bin/env python3
"""Print edition of My First 100 Hindi Words, 8.5 x 11in for KDP.

One word per page: the word large, the sound under it, the meaning, and three
dotted rows to trace it. A reader who can hold a pencil gets the workbook for
free inside the word list.
"""
from __future__ import annotations

from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import inch
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

from hindi_varnamala import (  # layout constants and helpers shared by the series
    ACCENT,
    BOTTOM,
    H,
    INK,
    LEFT,
    OUT,
    RIGHT,
    SOFT,
    TOP,
    TRACE,
    W,
    certificate_page,
    guides,
    page_header,
)
from wordlist import CHAPTERS, all_words

WORDS = all_words()
BODY_HI = "मेरा शरीर"


def register_fonts() -> None:
    pdfmetrics.registerFont(TTFont("Deva", str(Path(__file__).resolve().parents[1] / "fonts/NotoSansDevanagari.ttf")))
    pdfmetrics.registerFont(TTFont("Body", str(Path(__file__).resolve().parents[1] / "fonts/Inter.ttf")))
    pdfmetrics.registerFont(TTFont("Head", str(Path(__file__).resolve().parents[1] / "fonts/PoppinsSB.ttf")))


def title_page(c) -> None:
    c.setFillColor(ACCENT)
    c.setFont("Head", 13)
    c.drawCentredString(W / 2, H - 1.7 * inch, "MY FIRST HINDI WORKBOOK")
    c.setFillColor(INK)
    c.setFont("Head", 44)
    c.drawCentredString(W / 2, H - 2.9 * inch, "My First 100")
    c.drawCentredString(W / 2, H - 3.6 * inch, "Hindi Words")
    c.setFillColor(ACCENT)
    c.setFont("Deva", 30)
    c.drawCentredString(W / 2, H - 4.4 * inch, "मेरे पहले १०० शब्द")
    c.setFillColor(SOFT)
    c.setFont("Body", 14)
    c.drawCentredString(W / 2, H - 5.1 * inch, "Devanagari  ·  sound  ·  meaning  ·  tracing")

    tiles = [("माँ", "maa"), ("घर", "ghar"), ("आम", "aam")]
    for i, (letter, tr) in enumerate(tiles):
        tx = W / 2 - 2.0 * inch + i * 2.0 * inch
        c.setFillColor(HexColor("#ffffff"))
        c.setStrokeColor(HexColor("#e6dccb"))
        c.setLineWidth(1.5)
        c.roundRect(tx - 0.8 * inch, H - 7.9 * inch, 1.6 * inch, 1.8 * inch, 12, stroke=1, fill=1)
        c.setFont("Deva", 64)
        c.setFillColor(INK)
        c.drawCentredString(tx, H - 7.5 * inch, letter)
        c.setFont("Body", 11)
        c.setFillColor(SOFT)
        c.drawCentredString(tx, H - 7.8 * inch, tr)

    c.setFillColor(INK)
    c.setFont("Body", 12)
    for i, line in enumerate([
        "One hundred words a child really uses",
        "Every word with the sound written in English letters",
        "Three dotted rows on every page, so the word is written as it is learned",
        "For ages 3 to 6, and for beginners of any age",
    ]):
        c.drawCentredString(W / 2, H - 9.0 * inch - i * 0.3 * inch, line)

    c.setFillColor(SOFT)
    c.setFont("Body", 11)
    c.drawCentredString(W / 2, BOTTOM + 0.6 * inch, "Rajwinder")


def how_to_page(c) -> None:
    c.setFillColor(INK)
    c.setFont("Head", 20)
    c.drawString(LEFT, H - TOP - 0.8 * inch, "How to use this book")
    c.setFont("Deva", 14)
    c.setFillColor(ACCENT)
    c.drawString(LEFT, H - TOP - 1.15 * inch, "इस किताब को कैसे पढ़ें")

    lines = [
        ("Read the big word first, out loud.", "सबसे पहले बड़ा शब्द बोलिए।"),
        ("Then the sound line under it, which spells the word the way it sounds.", ""),
        ("Then the English meaning, so the word has a picture in the mind.", ""),
        ("Last, trace the grey word on the dotted rows, three times.", ""),
        ("Ten words a day is enough for a young child. Do not rush.", ""),
    ]
    y = H - TOP - 1.9 * inch
    c.setFont("Body", 12.5)
    for en, hi in lines:
        c.setFillColor(INK)
        c.drawString(LEFT, y, f"-  {en}")
        if hi:
            c.setFillColor(ACCENT)
            c.setFont("Deva", 12)
            c.drawString(LEFT + 0.35 * inch, y - 0.26 * inch, hi)
            c.setFont("Body", 12.5)
            y -= 0.26 * inch
        y -= 0.52 * inch

    c.setFillColor(INK)
    c.setFont("Head", 15)
    c.drawString(LEFT, y - 0.5 * inch, "The sounds you will see")
    sounds = [
        ("aa", "as in father"),
        ("i", "as in sit"),
        ("ee", "as in feet"),
        ("u", "as in put"),
        ("oo", "as in moon"),
        ("e", "as in bed"),
        ("ai", "as in aisle"),
        ("au", "as in owl"),
    ]
    y -= 0.95 * inch
    c.setFont("Body", 11.5)
    for i, (sound, hint) in enumerate(sounds):
        col = i % 2
        if col == 0 and i:
            y -= 0.34 * inch
        x = LEFT + col * 3.3 * inch
        c.setFillColor(ACCENT)
        c.setFont("Head", 12)
        c.drawString(x, y, sound)
        c.setFillColor(SOFT)
        c.setFont("Body", 11.5)
        c.drawString(x + 0.6 * inch, y, hint)

    c.setFillColor(SOFT)
    c.setFont("Body", 11)
    c.drawString(LEFT, BOTTOM + 1.0 * inch,
                 "A dot under a letter makes the sound softer and further back in the mouth.")


def contents_page(c) -> None:
    c.setFillColor(INK)
    c.setFont("Head", 20)
    c.drawString(LEFT, H - TOP - 0.8 * inch, "What is inside")
    y = H - TOP - 1.7 * inch
    start = 1
    for name, name_hi, words in CHAPTERS:
        c.setFillColor(INK)
        c.setFont("Head", 13)
        c.drawString(LEFT, y, name)
        c.setFillColor(SOFT)
        c.setFont("Deva", 12)
        c.drawString(LEFT + 3.0 * inch, y, name_hi)
        c.setFont("Body", 11.5)
        c.drawRightString(W - RIGHT, y, f"words {start}-{start + len(words) - 1}")
        start += len(words)
        y -= 0.42 * inch
    c.setFillColor(SOFT)
    c.setFont("Body", 11)
    c.drawString(LEFT, y - 0.4 * inch, "100 words in all, each on its own page.")


def word_size(word: str) -> int:
    if len(word) <= 3:
        return 130
    if len(word) == 4:
        return 108
    if len(word) == 5:
        return 92
    return 76


def word_page(c, idx: int, chapter: str, chapter_hi: str,
              deva: str, tr: str, en: str) -> None:
    page_header(c, chapter.upper(), f"Word {idx} of 100")

    c.setFillColor(INK)
    c.setFont("Deva", word_size(deva))
    c.drawCentredString(W / 2, H - TOP - 2.2 * inch, deva)

    c.setFillColor(ACCENT)
    c.setFont("Body", 24)
    c.drawCentredString(W / 2, H - TOP - 2.75 * inch, tr)

    c.setFillColor(INK)
    c.setFont("Head", 26)
    c.drawCentredString(W / 2, H - TOP - 3.3 * inch, en)

    c.setFillColor(SOFT)
    c.setFont("Deva", 12)
    c.drawCentredString(W / 2, H - TOP - 3.65 * inch, chapter_hi)

    c.setFillColor(SOFT)
    c.setFont("Body", 10)
    c.drawString(LEFT, H - TOP - 4.25 * inch, "Trace the word four times, then say it again.")

    y = H - TOP - 4.9 * inch
    for _ in range(4):
        guides(c, LEFT, W - RIGHT, y)
        c.setFillColor(TRACE)
        c.setFont("Deva", 40 if len(deva) <= 5 else 32)
        c.drawString(LEFT + 0.06 * inch, y + 0.04 * inch, deva)
        c.drawString(LEFT + 2.6 * inch, y + 0.04 * inch, deva)
        y -= 1.05 * inch

    guides(c, LEFT, W - RIGHT, y)
    c.setFillColor(SOFT)
    c.setFont("Body", 9.5)
    c.drawString(LEFT, y - 0.45 * inch, "Now write it yourself, and say it once more.")

    c.setFont("Body", 10)
    c.drawCentredString(W / 2, BOTTOM + 0.55 * inch,
                        f"Say \u201c{tr}\u201d. It means {en}.")


def series_page(c) -> None:
    c.setFillColor(INK)
    c.setFont("Head", 18)
    c.drawString(LEFT, H - TOP - 0.9 * inch, "More books in this series")
    items = [
        ("Hindi Varnamala Tracing Book for Kids Ages 3-6",
         "All 50 letters, one page each, with big trace lines."),
        ("Hindi Varnamala Tracing Workbook: Extended Edition",
         "Letters, numbers 1-20 and twelve shapes, 102 pages."),
        ("Hindi Numbers and Shapes",
         "Count 1 to 20 and learn twelve shapes, in Hindi and English."),
        ("Punjabi Painti Tracing Book for Kids Ages 3-6",
         "All 39 Gurmukhi letters, with Punjabi words and meanings."),
    ]
    y = H - TOP - 1.7 * inch
    for title, note in items:
        c.setFillColor(INK)
        c.setFont("Head", 12.5)
        c.drawString(LEFT, y, title)
        c.setFillColor(SOFT)
        c.setFont("Body", 11)
        c.drawString(LEFT, y - 0.26 * inch, note)
        y -= 0.72 * inch

    c.setFillColor(SOFT)
    c.setFont("Body", 11)
    c.drawString(LEFT, y - 0.3 * inch, "Published by Rajwinder. Made for home practice and for")
    c.drawString(LEFT, y - 0.55 * inch, "families living away from India.")


def build_interior(path: Path) -> int:
    c = canvas.Canvas(str(path), pagesize=(W, H))
    c.setTitle("My First 100 Hindi Words - print edition")
    title_page(c)
    c.showPage()
    how_to_page(c)
    c.showPage()
    contents_page(c)
    c.showPage()

    for i, (chapter, chapter_hi, deva, tr, en) in enumerate(WORDS, start=1):
        word_page(c, i, chapter, chapter_hi, deva, tr, en)
        c.showPage()

    certificate_page(c)
    c.showPage()
    series_page(c)
    c.showPage()
    c.save()
    return c.getPageNumber()


def main() -> None:
    register_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / "my-first-100-hindi-words-interior.pdf"
    pages = build_interior(path)
    print(f"interior: {pages - 1} pages -> {path}")


if __name__ == "__main__":
    main()
