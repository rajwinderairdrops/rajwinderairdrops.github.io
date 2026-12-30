#!/usr/bin/env python3
"""Package each unpacked extension into a store-ready zip.

The zip is the same file for three jobs: upload to a browser store, hand to a
direct customer, or keep as a release asset. Contents sit at the archive root so
`manifest.json` is the first thing a reviewer sees.

Usage:
    python3 scripts/build-extension-zips.py           # rebuild every zip
    python3 scripts/build-extension-zips.py --check   # fail if a zip is stale
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import zipfile
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXT = ROOT / "extensions"
PUBLIC = ROOT / "public" / "extensions" / "e"
BUNDLE_DIR = ROOT / "public" / "extensions" / "bundle"

SKIP_DIRS = {"test", "node_modules", "__pycache__"}
SKIP_NAMES = {".DS_Store", ".gitignore"}


def extensions() -> list[Path]:
    return sorted(
        p for p in EXT.iterdir() if p.is_dir() and (p / "manifest.json").exists()
    )


def package_files(ext_dir: Path) -> list[Path]:
    files = []
    for path in sorted(ext_dir.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(ext_dir)
        if any(part in SKIP_DIRS for part in rel.parts):
            continue
        if path.name in SKIP_NAMES or path.suffix == ".zip":
            continue
        files.append(path)
    return files


def zip_target(ext_dir: Path, version: str) -> Path:
    return PUBLIC / ext_dir.name / f"{ext_dir.name}-{version}.zip"


def build(ext_dir: Path) -> Path:
    manifest = json.loads((ext_dir / "manifest.json").read_text())
    version = manifest["version"]
    target = zip_target(ext_dir, version)
    target.parent.mkdir(parents=True, exist_ok=True)
    files = package_files(ext_dir)
    if not files:
        raise SystemExit(f"{ext_dir.name}: nothing to package")
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for path in files:
            zf.write(path, path.relative_to(ext_dir).as_posix())
    return target


def bundle(zips: list[Path]) -> Path:
    BUNDLE_DIR.mkdir(parents=True, exist_ok=True)
    target = BUNDLE_DIR / f"raju369-extensions-{date.today().isoformat()}.zip"
    readme = BUNDLE_DIR / "README.txt"
    readme.write_text(
        "RAJU369 browser extensions bundle\n"
        "================================\n\n"
        "Each zip in this bundle is one complete, unpacked extension.\n\n"
        "Install in Chrome, Edge, Brave or Opera:\n"
        "  1. Unzip the extension you want.\n"
        "  2. Open chrome://extensions (edge://extensions, brave://extensions).\n"
        "  3. Turn on Developer mode.\n"
        "  4. Click Load unpacked and pick the unzipped folder.\n\n"
        "Install in Firefox:\n"
        "  1. Open about:debugging#/runtime/this-firefox.\n"
        "  2. Click Load Temporary Add-on and pick manifest.json.\n\n"
        "Every extension works offline and keeps its data in your own browser.\n"
        "A Pro key from Gumroad removes the free plan limits; paste it in the\n"
        "extension popup under Activate Pro.\n\n"
        "Support: reply to your purchase email.\n",
        encoding="utf-8",
    )
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for path in zips:
            zf.write(path, path.name)
        zf.write(readme, "README.txt")
    return target


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def check() -> int:
    problems = []
    for ext_dir in extensions():
        manifest = json.loads((ext_dir / "manifest.json").read_text())
        target = zip_target(ext_dir, manifest["version"])
        if not target.exists():
            problems.append(f"{target.relative_to(ROOT)} is missing")
            continue
        with zipfile.ZipFile(target) as zf:
            names = zf.namelist()
            if "manifest.json" not in names:
                problems.append(f"{target.name}: manifest.json is not at the archive root")
                continue
            packed = json.loads(zf.read("manifest.json"))
            if packed != manifest:
                problems.append(f"{target.name}: bundled manifest.json differs from the source")
            for path in package_files(ext_dir):
                rel = path.relative_to(ext_dir).as_posix()
                if rel not in names:
                    problems.append(f"{target.name}: {rel} is not packaged")
                    break
    if problems:
        print("Extension packages are stale:", file=sys.stderr)
        for problem in problems:
            print(f"  - {problem}", file=sys.stderr)
        print("Run: python3 scripts/build-extension-zips.py", file=sys.stderr)
        return 1
    print(f"All {len(extensions())} extension zips are up to date")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if args.check:
        return check()
    zips = [build(ext_dir) for ext_dir in extensions()]
    for path in zips:
        print(f"{path.relative_to(ROOT)}  {path.stat().st_size // 1024} KB  {digest(path)[:12]}")
    print(f"{bundle(zips).relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
