#!/usr/bin/env python3
"""Interior for the Hindi letter tracing workbook, sized and margined for KDP.

Page is 8.5x11in with a 0.75in gutter, which keeps every stroke inside the
print-safe area of a 60-page black-ink paperback.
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

W, H = 8.5 * inch, 11 * inch
LEFT, RIGHT, TOP, BOTTOM = 0.9 * inch, 0.75 * inch, 0.75 * inch, 0.75 * inch

INK = HexColor("#1c2b3a")
SOFT = HexColor("#7b8794")
TRACE = HexColor("#d5d9de")
ACCENT = HexColor("#c8622f")
PAPER = HexColor("#f7f4ef")

VOWELS = [
    ("अ", "a", "अनार", "anār", "pomegranate"),
    ("आ", "ā", "आम", "ām", "mango"),
    ("इ", "i", "इमली", "imlī", "tamarind"),
    ("ई", "ī", "ईख", "īkh", "sugarcane"),
    ("उ", "u", "उल्लू", "ullū", "owl"),
    ("ऊ", "ū", "ऊन", "ūn", "wool"),
    ("ऋ", "ri", "ऋषि", "rishi", "sage"),
    ("ए", "e", "एक", "ek", "one"),
    ("ऐ", "ai", "ऐनक", "ainak", "spectacles"),
    ("ओ", "o", "ओखली", "okhlī", "mortar"),
    ("औ", "au", "औज़ार", "auzār", "tool"),
    ("अं", "an", "अंगूर", "angūr", "grapes"),
    ("अः", "ah", "दुःख", "duḥkh", "sorrow"),
]

CONSONANTS = [
    ("क", "ka", "कमल", "kamal", "lotus"),
    ("ख", "kha", "खरगोश", "khargosh", "rabbit"),
    ("ग", "ga", "गमला", "gamlā", "flower pot"),
    ("घ", "gha", "घर", "ghar", "house"),
    ("ङ", "ṅa", "वाङ्मय", "vāṅmaya", "literature"),
    ("च", "cha", "चम्मच", "chammach", "spoon"),
    ("छ", "chha", "छाता", "chhātā", "umbrella"),
    ("ज", "ja", "जहाज़", "jahāz", "ship"),
    ("झ", "jha", "झंडा", "jhaṇḍā", "flag"),
    ("ञ", "ña", "चञ्चल", "chañchal", "restless"),
    ("ट", "ṭa", "टमाटर", "ṭamāṭar", "tomato"),
    ("ठ", "ṭha", "ठेला", "ṭhelā", "handcart"),
    ("ड", "ḍa", "डमरू", "ḍamarū", "drum"),
    ("ढ", "ḍha", "ढोल", "ḍhol", "drum"),
    ("ण", "ṇa", "हिरण", "hiraṇ", "deer"),
    ("त", "ta", "तरबूज़", "tarbūz", "watermelon"),
    ("थ", "tha", "थर्मस", "tharmas", "flask"),
    ("द", "da", "दरवाज़ा", "darvāzā", "door"),
    ("ध", "dha", "धनुष", "dhanush", "bow"),
    ("न", "na", "नल", "nal", "tap"),
    ("प", "pa", "पतंग", "patang", "kite"),
    ("फ", "pha", "फल", "phal", "fruit"),
    ("ब", "ba", "बकरी", "bakrī", "goat"),
    ("भ", "bha", "भालू", "bhālū", "bear"),
    ("म", "ma", "मछली", "machhlī", "fish"),
    ("य", "ya", "यान", "yān", "vehicle"),
    ("र", "ra", "रथ", "rath", "chariot"),
    ("ल", "la", "लड्डू", "laḍḍū", "sweet"),
    ("व", "va", "वन", "van", "forest"),
    ("श", "sha", "शेर", "sher", "lion"),
    ("ष", "ṣha", "षट्कोण", "shaṭkoṇ", "hexagon"),
    ("स", "sa", "सूरज", "sūraj", "sun"),
    ("ह", "ha", "हाथी", "hāthī", "elephant"),
]

JOINED = [
    ("क्ष", "ksha", "क्षत्रिय", "kshatriya", "warrior"),
    ("त्र", "tra", "त्रिशूल", "trishūl", "trident"),
    ("ज्ञ", "gya", "ज्ञान", "gyān", "knowledge"),
    ("श्र", "shra", "श्री", "shrī", "Shri"),
]


def register_fonts() -> None:
    pdfmetrics.registerFont(TTFont("Deva", str(FONT_DIR / "NotoSansDevanagari.ttf")))
    pdfmetrics.registerFont(TTFont("Body", str(FONT_DIR / "Inter.ttf")))
    pdfmetrics.registerFont(TTFont("Head", str(FONT_DIR / "PoppinsSB.ttf")))


def shape(c, kind: str, cx: float, cy: float, r: float) -> None:
    c.setStrokeColor(SOFT)
    c.setLineWidth(2)
    if kind == "sun":
        c.circle(cx, cy, r * 0.52)
        for i in range(8):
            a = math.pi * 2 * i / 8
            c.line(cx + math.cos(a) * r * 0.72, cy + math.sin(a) * r * 0.72,
                   cx + math.cos(a) * r, cy + math.sin(a) * r)
    elif kind == "star":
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
    elif kind == "flower":
        for i in range(6):
            a = math.pi * 2 * i / 6
            c.circle(cx + math.cos(a) * r * 0.5, cy + math.sin(a) * r * 0.5, r * 0.34)
        c.circle(cx, cy, r * 0.2)
    elif kind == "cloud":
        c.circle(cx - r * 0.42, cy, r * 0.36)
        c.circle(cx + r * 0.1, cy + r * 0.16, r * 0.44)
        c.circle(cx + r * 0.5, cy - r * 0.02, r * 0.32)
        c.line(cx - r * 0.78, cy - r * 0.34, cx + r * 0.82, cy - r * 0.34)
    elif kind == "fish":
        p = c.beginPath()
        p.moveTo(cx + r * 0.85, cy)
        p.curveTo(cx + r * 0.4, cy + r * 0.6, cx - r * 0.5, cy + r * 0.6, cx - r * 0.85, cy)
        p.curveTo(cx - r * 0.5, cy - r * 0.6, cx + r * 0.4, cy - r * 0.6, cx + r * 0.85, cy)
        c.drawPath(p)
        c.circle(cx + r * 0.5, cy + r * 0.12, r * 0.07)
    elif kind == "house":
        c.rect(cx - r * 0.5, cy - r * 0.5, r, r * 0.7, stroke=1, fill=0)
        p = c.beginPath()
        p.moveTo(cx - r * 0.62, cy + r * 0.16)
        p.lineTo(cx, cy + r * 0.78)
        p.lineTo(cx + r * 0.62, cy + r * 0.16)
        c.drawPath(p)
        c.rect(cx - r * 0.12, cy - r * 0.5, r * 0.24, r * 0.34, stroke=1, fill=0)
    elif kind == "tree":
        c.rect(cx - r * 0.09, cy - r * 0.78, r * 0.18, r * 0.6, stroke=1, fill=0)
        c.circle(cx, cy + r * 0.2, r * 0.52)
    elif kind == "heart":
        p = c.beginPath()
        p.moveTo(cx, cy - r * 0.7)
        p.curveTo(cx - r * 1.1, cy + r * 0.15, cx - r * 0.34, cy + r * 0.95, cx, cy + r * 0.36)
        p.curveTo(cx + r * 0.34, cy + r * 0.95, cx + r * 1.1, cy + r * 0.15, cx, cy - r * 0.7)
        c.drawPath(p)
    elif kind == "balloon":
        c.ellipse(cx - r * 0.45, cy - r * 0.2, cx + r * 0.45, cy + r * 0.85, stroke=1, fill=0)
        p = c.beginPath()
        p.moveTo(cx, cy - r * 0.2)
        p.curveTo(cx + r * 0.2, cy - r * 0.55, cx - r * 0.2, cy - r * 0.7, cx, cy - r * 0.95)
        c.drawPath(p)
    else:
        c.circle(cx, cy, r)


SHAPES = ["sun", "star", "flower", "cloud", "fish", "house", "tree", "heart", "balloon", "circle"]


def guides(c, x0: float, x1: float, y: float) -> None:
    c.setDash(2, 3)
    c.setStrokeColor(HexColor("#c3c9d0"))
    c.setLineWidth(0.8)
    c.line(x0, y + 0.52 * inch, x1, y + 0.52 * inch)
    c.line(x0, y, x1, y)
    c.setDash()
    c.setStrokeColor(HexColor("#9aa4ae"))
    c.setLineWidth(1)
    c.line(x0, y - 0.26 * inch, x1, y - 0.26 * inch)


def trace_row(c, x0: float, y: float, letter: str, count: int = 7, size: int = 42,
              font: str = "Deva") -> None:
    c.setFont(font, size)
    c.setFillColor(TRACE)
    for i in range(count):
        c.drawString(x0 + i * 0.78 * inch, y + 0.02 * inch, letter)


def letter_page(c, entry, idx: int, total: int, kind: str, *, font: str = "Deva",
                header: str = "HINDI VARNAMALA", caption: str = "·  आकृति रंगिए",
                caption_font: str = "Deva") -> None:
    letter, translit, word, word_tr, meaning = entry

    c.setFillColor(INK)
    c.setFont("Head", 11)
    c.drawString(LEFT, H - TOP - 0.1 * inch, header)
    c.setFillColor(SOFT)
    c.setFont("Body", 9.5)
    c.drawRightString(W - RIGHT, H - TOP - 0.1 * inch, f"{kind} {idx} of {total}")

    c.setFillColor(INK)
    c.setFont(font, 112)
    c.drawString(LEFT, H - TOP - 1.9 * inch, letter)
    c.setFillColor(SOFT)
    c.setFont("Body", 13)
    c.drawString(LEFT + 0.06 * inch, H - TOP - 2.25 * inch, translit)

    card_x, card_w = W - RIGHT - 3.0 * inch, 3.0 * inch
    card_y, card_h = H - TOP - 2.15 * inch, 1.5 * inch
    c.setFillColor(HexColor("#ffffff"))
    c.setStrokeColor(HexColor("#e6e1d8"))
    c.setLineWidth(1)
    c.roundRect(card_x, card_y, card_w, card_h, 10, stroke=1, fill=1)
    c.setFillColor(INK)
    c.setFont(font, 30)
    c.drawCentredString(card_x + card_w / 2, card_y + card_h - 0.62 * inch, word)
    c.setFillColor(ACCENT)
    c.setFont("Body", 12)
    c.drawCentredString(card_x + card_w / 2, card_y + card_h - 0.95 * inch, word_tr)
    c.setFillColor(SOFT)
    c.setFont("Body", 10.5)
    c.drawCentredString(card_x + card_w / 2, card_y + card_h - 1.24 * inch, meaning)

    top_row = H - TOP - 3.45 * inch
    for r in range(5):
        y = top_row - r * 0.95 * inch
        guides(c, LEFT, W - RIGHT, y)
        trace_row(c, LEFT, y, letter, font=font)

    c.setFillColor(SOFT)
    c.setFont("Body", 10)
    label = "Colour the shape"
    c.drawString(LEFT, BOTTOM + 1.75 * inch, label)
    c.setFont(caption_font, 11)
    c.drawString(LEFT + pdfmetrics.stringWidth(label, "Body", 10) + 0.18 * inch,
                 BOTTOM + 1.75 * inch, caption)
    shape(c, SHAPES[idx % len(SHAPES)], W / 2, BOTTOM + 0.95 * inch, 0.55 * inch)

    c.setFont("Body", 8)
    c.setFillColor(HexColor("#a9b1b8"))
    c.drawRightString(W - RIGHT, BOTTOM - 0.02 * inch, str(c.getPageNumber()))


def title_page(c) -> None:
    c.setFillColor(ACCENT)
    c.setFont("Head", 11)
    c.drawCentredString(W / 2, H - 2.1 * inch, "MY FIRST HINDI WORKBOOK")
    c.setFillColor(INK)
    c.setFont("Head", 34)
    c.drawCentredString(W / 2, H - 3.1 * inch, "Hindi Varnamala")
    c.setFont("Head", 26)
    c.drawCentredString(W / 2, H - 3.7 * inch, "Tracing Practice")
    c.setFillColor(SOFT)
    c.setFont("Deva", 22)
    c.drawCentredString(W / 2, H - 4.5 * inch, "स्वर और व्यंजन लिखना सीखिए")
    c.setFont("Body", 12)
    c.drawCentredString(W / 2, H - 5.0 * inch,
                        "50 letters  ·  big trace lines  ·  Hindi words with English meanings")
    for i, s in enumerate(["star", "sun", "flower"]):
        shape(c, s, W / 2 + (i - 1) * 1.5 * inch, H - 6.2 * inch, 0.45 * inch)
    c.setFillColor(INK)
    c.setFont("Head", 12)
    c.drawCentredString(W / 2, 2.3 * inch, "Ages 3 to 6")
    c.setFont("Body", 10)
    c.setFillColor(SOFT)
    c.drawCentredString(W / 2, 1.9 * inch, "Name  ______________________________")


def how_to_page(c) -> None:
    c.setFillColor(INK)
    c.setFont("Head", 20)
    c.drawString(LEFT, H - TOP - 0.5 * inch, "How to use this book")
    c.setFont("Deva", 15)
    c.drawString(LEFT, H - TOP - 1.0 * inch, "इस किताब का इस्तेमाल कैसे करें")
    steps = [
        ("1", "Say the sound", "ऊँगली से अक्षर दिखाइए और आवाज़ निकालिए।",
         "Point at the letter and say the sound out loud."),
        ("2", "Trace with a finger", "पहले ऊँगली से, फिर पेंसिल से।",
         "Trace the grey letters with a finger, then with a pencil."),
        ("3", "Write it alone", "आखिरी पंक्ति खुद लिखिए।",
         "Use the last row to write the letter without help."),
        ("4", "Say the word", "ऊपर दिया शब्द बोलिए।",
         "Read the word in the card and say it twice."),
        ("5", "Colour the shape", "आखिर में आकृति रंगिए।",
         "Colour the shape at the bottom of the page."),
    ]
    y = H - TOP - 1.7 * inch
    for num, en, hi, note in steps:
        c.setFillColor(HexColor("#ffffff"))
        c.setStrokeColor(HexColor("#e6e1d8"))
        c.roundRect(LEFT, y - 0.95 * inch, W - LEFT - RIGHT, 0.95 * inch, 8, stroke=1, fill=1)
        c.setFillColor(ACCENT)
        c.setFont("Head", 16)
        c.drawString(LEFT + 0.2 * inch, y - 0.42 * inch, num)
        c.setFillColor(INK)
        c.setFont("Head", 11.5)
        c.drawString(LEFT + 0.6 * inch, y - 0.3 * inch, en)
        c.setFont("Deva", 11)
        c.drawString(LEFT + 0.6 * inch, y - 0.55 * inch, hi)
        c.setFillColor(SOFT)
        c.setFont("Body", 9)
        c.drawString(LEFT + 0.6 * inch, y - 0.78 * inch, note)
        y -= 1.12 * inch
    c.setFillColor(SOFT)
    c.setFont("Body", 9)
    c.drawString(LEFT, BOTTOM + 0.3 * inch,
                 "Tip: ten minutes a day beats one long session. Stop while it is still fun.")


def chart_page(c, entries, heading: str, sub: str) -> None:
    c.setFillColor(INK)
    c.setFont("Head", 18)
    c.drawString(LEFT, H - TOP - 0.4 * inch, heading)
    c.setFillColor(SOFT)
    c.setFont("Deva", 12)
    c.drawString(LEFT, H - TOP - 0.75 * inch, sub)
    cols = 5
    cell_w = (W - LEFT - RIGHT) / cols
    cell_h = 1.0 * inch
    y0 = H - TOP - 1.35 * inch
    for i, entry in enumerate(entries):
        r, col = divmod(i, cols)
        x = LEFT + col * cell_w
        y = y0 - r * cell_h
        c.setFillColor(HexColor("#ffffff"))
        c.setStrokeColor(HexColor("#e6e1d8"))
        c.roundRect(x + 0.03 * inch, y - cell_h + 0.1 * inch,
                    cell_w - 0.06 * inch, cell_h - 0.12 * inch, 6, stroke=1, fill=1)
        c.setFillColor(INK)
        c.setFont("Deva", 26)
        c.drawCentredString(x + cell_w / 2, y - 0.52 * inch, entry[0])
        c.setFillColor(SOFT)
        c.setFont("Body", 8.5)
        c.drawCentredString(x + cell_w / 2, y - 0.78 * inch, entry[1])


def certificate_page(c) -> None:
    c.setStrokeColor(ACCENT)
    c.setLineWidth(2)
    c.rect(0.8 * inch, 1.2 * inch, W - 1.6 * inch, H - 2.4 * inch)
    c.setFillColor(ACCENT)
    c.setFont("Head", 13)
    c.drawCentredString(W / 2, H - 2.6 * inch, "CERTIFICATE OF PRACTICE")
    c.setFillColor(INK)
    c.setFont("Deva", 20)
    c.drawCentredString(W / 2, H - 3.4 * inch, "अभ्यास पूरा हुआ")
    c.setFont("Body", 12)
    c.setFillColor(SOFT)
    c.drawCentredString(W / 2, H - 4.1 * inch, "This certifies that")
    c.setStrokeColor(HexColor("#c3c9d0"))
    c.line(W / 2 - 2.2 * inch, H - 5.3 * inch, W / 2 + 2.2 * inch, H - 5.3 * inch)
    c.setFillColor(SOFT)
    c.setFont("Body", 11)
    c.drawCentredString(W / 2, H - 5.8 * inch, "has finished all 50 Hindi letters")
    for i, s in enumerate(["star", "heart", "sun", "flower", "balloon"]):
        shape(c, s, 1.7 * inch + i * 1.35 * inch, 3.6 * inch, 0.38 * inch)
    c.setFillColor(INK)
    c.setFont("Body", 10)
    c.drawString(0.9 * inch, 2.0 * inch, "Date  ______________")
    c.drawRightString(W - 0.9 * inch, 2.0 * inch, "Signed  ______________")


def page_header(c, left_text: str, right_text: str) -> None:
    c.setFillColor(INK)
    c.setFont("Head", 11)
    c.drawString(LEFT, H - TOP - 0.1 * inch, left_text)
    c.setFillColor(SOFT)
    c.setFont("Body", 9.5)
    c.drawRightString(W - RIGHT, H - TOP - 0.1 * inch, right_text)


def number_page(c, n: int, idx: int) -> None:
    page_header(c, "NUMBERS 1-20", f"Number {n}")
    c.setFillColor(INK)
    c.setFont("Head", 140)
    c.drawString(LEFT, H - TOP - 2.1 * inch, str(n))
    c.setFillColor(SOFT)
    c.setFont("Body", 13)
    c.drawString(LEFT + 0.05 * inch, H - TOP - 2.45 * inch, WORDS_EN[n - 1])

    y = H - TOP - 3.5 * inch
    for _ in range(4):
        guides(c, LEFT, W - RIGHT, y)
        c.setFont("Head", 42)
        c.setFillColor(TRACE)
        for i in range(7):
            c.drawString(LEFT + i * 0.78 * inch, y + 0.02 * inch, str(n))
        y -= 0.95 * inch

    c.setFillColor(SOFT)
    c.setFont("Body", 10)
    c.drawString(LEFT, BOTTOM + 1.75 * inch, "Count and colour")
    cx, cy = LEFT + 0.4 * inch, BOTTOM + 1.05 * inch
    for i in range(n):
        col, row = i % 10, i // 10
        c.circle(cx + col * 0.62 * inch, cy - row * 0.62 * inch, 0.2 * inch)


def shape_page(c, kind: str, name_en: str, name_hi: str, idx: int) -> None:
    page_header(c, "SHAPES", f"Shape {idx}")
    c.setFillColor(INK)
    c.setFont("Head", 22)
    c.drawString(LEFT, H - TOP - 0.75 * inch, name_en)
    c.setFillColor(SOFT)
    c.setFont("Deva", 16)
    c.drawString(LEFT, H - TOP - 1.05 * inch, name_hi)
    shape(c, kind, W / 2, H - TOP - 3.3 * inch, 1.25 * inch)
    c.setFillColor(SOFT)
    c.setFont("Body", 10)
    c.drawString(LEFT, BOTTOM + 1.75 * inch, "Trace the word, then colour the shape")
    y = BOTTOM + 1.2 * inch
    for _ in range(2):
        guides(c, LEFT, W - RIGHT, y)
        c.setFont("Head", 30)
        c.setFillColor(TRACE)
        for i in range(3):
            c.drawString(LEFT + i * 2.2 * inch, y + 0.02 * inch, name_en)
        y -= 0.9 * inch
    shape(c, kind, W / 2 + 2.4 * inch, BOTTOM + 2.4 * inch, 0.55 * inch)


def revision_page(c, entries, idx: int, total: int) -> None:
    page_header(c, "REVISION", f"Practice {idx} of {total}")
    c.setFillColor(INK)
    c.setFont("Head", 16)
    c.drawString(LEFT, H - TOP - 0.7 * inch, "Read the letter, then write it in the empty rows")
    c.setFillColor(SOFT)
    c.setFont("Deva", 13)
    c.drawString(LEFT, H - TOP - 1.0 * inch, "अक्षर पढ़िए और खाली पंक्तियों में लिखिए")
    y = H - TOP - 1.9 * inch
    for letter, translit, *_ in entries:
        c.setFillColor(INK)
        c.setFont("Deva", 40)
        c.drawString(LEFT, y, letter)
        c.setFillColor(SOFT)
        c.setFont("Body", 11)
        c.drawString(LEFT + 0.95 * inch, y + 0.1 * inch, translit)
        guides(c, LEFT + 1.5 * inch, W - RIGHT, y + 0.05 * inch)
        y -= 1.05 * inch


def words_page(c, idx: int) -> None:
    page_header(c, "MY OWN WORDS", f"Page {idx}")
    c.setFillColor(INK)
    c.setFont("Head", 18)
    c.drawString(LEFT, H - TOP - 0.7 * inch, "Write words you have learned")
    c.setFillColor(SOFT)
    c.setFont("Deva", 13)
    c.drawString(LEFT, H - TOP - 1.0 * inch, "जो शब्द सीखे हैं, उन्हें यहाँ लिखिए")
    y = H - TOP - 1.9 * inch
    for i in range(12):
        guides(c, LEFT, W - RIGHT, y)
        c.setFillColor(HexColor("#b9c0c7"))
        c.setFont("Body", 9)
        c.drawString(LEFT, y - 0.2 * inch, str(i + 1))
        y -= 0.68 * inch


WORDS_EN = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
            "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen",
            "eighteen", "nineteen", "twenty"]

SHAPE_SET = [
    ("circle", "Circle", "वृत्त"),
    ("star", "Star", "तारा"),
    ("heart", "Heart", "दिल"),
    ("sun", "Sun", "सूरज"),
    ("house", "House", "घर"),
    ("tree", "Tree", "पेड़"),
    ("fish", "Fish", "मछली"),
    ("flower", "Flower", "फूल"),
    ("cloud", "Cloud", "बादल"),
    ("balloon", "Balloon", "गुब्बारा"),
    ("star", "Star", "तारा"),
    ("circle", "Circle", "वृत्त"),
]


def build_interior(path: Path, extended: bool = False) -> int:
    c = canvas.Canvas(str(path), pagesize=(W, H))
    c.setTitle("Hindi Varnamala Tracing Practice")
    title_page(c)
    c.showPage()
    how_to_page(c)
    c.showPage()
    chart_page(c, VOWELS, "स्वर  ·  Vowels", "Say each sound, then find its page")
    c.showPage()
    chart_page(c, CONSONANTS[:20], "व्यंजन  ·  Consonants (1 of 2)", "क से न तक")
    c.showPage()
    chart_page(c, CONSONANTS[20:], "व्यंजन  ·  Consonants (2 of 2)", "प से ह तक")
    c.showPage()

    for i, entry in enumerate(VOWELS, start=1):
        letter_page(c, entry, i, len(VOWELS), "Vowel")
        c.showPage()
    for i, entry in enumerate(CONSONANTS, start=1):
        letter_page(c, entry, i, len(CONSONANTS), "Consonant")
        c.showPage()
    for i, entry in enumerate(JOINED, start=1):
        letter_page(c, entry, i, len(JOINED), "Joined letter")
        c.showPage()

    if extended:
        for n in range(1, 21):
            number_page(c, n, n)
            c.showPage()
        for i, (kind, en, hi) in enumerate(SHAPE_SET, start=1):
            shape_page(c, kind, en, hi, i)
            c.showPage()
        for i in range(10):
            chunk = (VOWELS + CONSONANTS)[i * 5:(i + 1) * 5]
            revision_page(c, chunk, i + 1, 10)
            c.showPage()
        for i in range(4):
            words_page(c, i + 1)
            c.showPage()

    certificate_page(c)
    c.showPage()
    c.save()
    return c.getPageNumber()


def main() -> None:
    register_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    import sys

    extended = "--extended" in sys.argv
    name = "hindi-varnamala-extended-interior.pdf" if extended else "hindi-varnamala-interior.pdf"
    pages = build_interior(OUT / name, extended=extended)
    print(f"interior: {pages - 1} pages -> {OUT / name}")


if __name__ == "__main__":
    main()
