#!/usr/bin/env python3
"""Turn the HTML designs into the files a buyer actually gets.

Each design renders twice: a print-ready PDF and a PNG preview for the shop
page and the pins.
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DESIGNS = ROOT / "designs"
PDF = ROOT / "out/pdf"
PREVIEW = ROOT / "out/preview"

SIZES = {"a4": (794, 1123), "a5": (559, 794), "invite": (480, 672), "square": (794, 794)}

PAGE = {"a4": "A4", "a5": "A5", "invite": "127mm 178mm", "square": "210mm 210mm"}


def render(html: Path, size: str) -> tuple[Path, Path]:
    w, h = SIZES[size]
    pdf = PDF / f"{html.stem}.pdf"
    png = PREVIEW / f"{html.stem}.png"
    subprocess.run([
        "chromium", "--headless", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
        f"--window-size={w},{h}", f"--print-to-pdf={pdf}", "--no-pdf-header-footer",
        f"file://{html}",
    ], check=True, capture_output=True)
    subprocess.run([
        "chromium", "--headless", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
        f"--window-size={w},{h}", f"--screenshot={png}", f"file://{html}",
    ], check=True, capture_output=True)
    return pdf, png


def main() -> None:
    PDF.mkdir(parents=True, exist_ok=True)
    PREVIEW.mkdir(parents=True, exist_ok=True)
    only = sys.argv[1] if len(sys.argv) > 1 else None
    for html in sorted(DESIGNS.glob("*.html")):
        if only and only not in html.stem:
            continue
        size = "a4"
        head = html.read_text()[:1200]
        for key in ("a5", "invite", "square"):
            if f"data-size=\"{key}\"" in head:
                size = key
        pdf, png = render(html, size)
        print(f"{html.stem}: {pdf.name} {pdf.stat().st_size // 1024}kB -> {png.name}")


if __name__ == "__main__":
    main()
