#!/usr/bin/env python3
"""Zip each pack into the file a buyer downloads.

The zips go to a private repo, not this one: the source it builds from is
public, so the paid files cannot live here.
"""
from __future__ import annotations

import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "products/out/pdf"
OUT = ROOT / "products/out/bundles"

PACK_FILES = {
    "shaadi-invitation-pack": ["wedding-invite"],
    "birthday-invite-pack": ["birthday-invite"],
    "resume-cv-pack": ["resume-modern", "resume-classic", "cover-letter"],
    "shop-price-list-pack": ["shop-price-list"],
    "tuition-class-pack": ["tuition-poster"],
    "instagram-post-pack": ["instagram-post"],
}

README = """{name_hi} — {name_en}

इस फोल्डर में जो है:
{files}

कैसे इस्तेमाल करें
1. PDF को मोबाइल या कंप्यूटर पर खोलिए (Google Drive, Adobe Reader, किसी भी ऐप में)।
2. प्रिंट कराने के लिए: A4 या जिस साइज़ का पेज है, "Actual size / 100%" चुनिए।
   "Fit to page" चुनने पर हाशिया कट सकता है।
3. WhatsApp पर भेजना है? PDF को सीधे अटैच कर दीजिए, या PNG चाहिए तो बताइए।

नाम और फोन बदलवाना है?
ऑर्डर के साथ अपनी डिटेल भेज दीजिए, हम आपकी कॉपी बनाकर भेज देंगे। इसका कोई अलग
चार्ज नहीं है।

ध्यान दें
- नमूने में जो नाम, फोन नंबर और पता हैं, वे उदाहरण के लिए हैं।
- फाइल सिर्फ आपके इस्तेमाल के लिए है। दोबारा बेचना या सबको बाँटना मना है।
"""


def main() -> None:
    catalogue = json.loads((ROOT / "data/templates.json").read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    for pack in catalogue["packs"]:
        slug = pack["slug"]
        names = PACK_FILES.get(slug)
        if not names:
            print(f"skip {slug}: no designs yet")
            continue
        pdfs = [PDF / f"{n}.pdf" for n in names]
        missing = [p.name for p in pdfs if not p.exists()]
        if missing:
            print(f"skip {slug}: missing {missing}")
            continue
        listing = [f"{n}.pdf" for n in names]
        text = README.format(name_hi=pack["name_hi"], name_en=pack["name_en"],
                             files="\n".join(f"- {f}" for f in listing))
        zip_path = OUT / f"{slug}.zip"
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
            zf.writestr("पढ़ें-पहले.txt", text)
            for pdf in pdfs:
                zf.write(pdf, pdf.name)
        print(f"{slug}.zip {zip_path.stat().st_size // 1024}kB ({len(pdfs)} pdf)")


if __name__ == "__main__":
    main()
