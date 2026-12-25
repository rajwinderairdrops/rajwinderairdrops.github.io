#!/usr/bin/env python3
"""Turn the template catalogue into things a shop needs.

For each pack it writes:

  data/listings/<slug>.md    listing copy ready to paste into Payhip or Gumroad
  public/images/pins/*.png   1000x1500 pins for Pinterest and Instagram

Nothing here publishes a product. Payment and delivery stay with the shop the
owner chooses; this only removes the copywriting and the picture-making.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_images as art  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
CATALOGUE = ROOT / "data/templates.json"
LISTINGS = ROOT / "data/listings"
PINS = ROOT / "public/images/pins"


def tag_set(pack: dict) -> list[str]:
    """Payhip/Gumroad take 13 tags; keyword variants plus audience words."""
    base = list(pack["keywords"])
    extra = [
        f"{pack['name_en'].lower()} canva",
        "editable template",
        "instant download",
        "canva template",
        f"{pack['name_en'].lower()} printable",
    ]
    out, seen = [], set()
    for tag in base + extra:
        t = tag.strip().lower()[:40]
        if t and t not in seen:
            seen.add(t)
            out.append(t)
    return out[:13]


def listing(pack: dict) -> str:
    includes = "\n".join(f"- {i}" for i in pack["includes"])
    tags = ", ".join(tag_set(pack))
    return f"""# {pack['name_en']} — {pack['name_hi']}

## Title (60 chars max)
{pack['name_en']} | Editable Canva Templates

## Short description
{pack['name_hi']} — {' , '.join(pack['includes'])}. Canva me kholein, apna naam
aur photo lagayein, PDF ya image download karein. Koi design skill ki zaroorat nahi.

## Full description
Ye pack un logon ke liye hai jo {pack['audience']}.

Aapko milta hai:
{includes}

Kaise use karein:
1. Canva par free account banayein (ya apna existing).
2. File me diye gaye link se template kholein.
3. Text, colour aur photo badlein — layout waisa hi rahega.
4. Download: print ke liye PDF, WhatsApp ke liye PNG.

Note: ye Canva template hai, ready-made printed card nahi. Canva ka free plan
kaafi hai; kuch elements paid ho sakte hain, unhe free alternative se badal
diya gaya hai.

## Tags (13)
{tags}

## Price
INR {pack['price_inr']} | USD {pack['price_usd']}

## What the buyer gets after payment
- PDF with the Canva link
- Short "how to edit" sheet (1 page)
"""


def main() -> int:
    packs = json.loads(CATALOGUE.read_text(encoding="utf-8"))["packs"]
    LISTINGS.mkdir(parents=True, exist_ok=True)
    PINS.mkdir(parents=True, exist_ok=True)

    for idx, pack in enumerate(packs):
        (LISTINGS / f"{pack['slug']}.md").write_text(listing(pack), encoding="utf-8")

        pal = art.PALETTES[idx % len(art.PALETTES)]
        seed = sum(ord(c) for c in pack["slug"])
        pin = art.make_featured(
            pack["name_en"], "templates", seed, 1000, 1500, with_title=True, palette=pal
        )
        pin.save(PINS / f"{pack['slug']}-pin.png", optimize=True)
        story = art.make_featured(
            pack["name_hi"], "templates", seed + 7, 1080, 1080, with_title=True, palette=pal
        )
        story.save(PINS / f"{pack['slug']}-square.png", optimize=True)
        print(f"  {pack['slug']}: listing + 2 pins")

    print(f"{len(packs)} pack(s) written to data/listings and public/images/pins")
    return 0


if __name__ == "__main__":
    sys.exit(main())
