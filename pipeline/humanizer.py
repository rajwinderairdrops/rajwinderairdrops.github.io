#!/usr/bin/env python3
"""Step 4-5 of the human-touch workflow: editorial refinement + verification.

This module is deliberately honest about what happened. It records one of:

  not_run                 no provider configured (default)
  completed_local         the local rule-based editorial pass ran
  completed_external      an external service returned accepted text
  blocked_by_service      the service required login/CAPTCHA/payment, so we stopped
  rejected_meaning_drift  external output lost facts, links or headings
  failed                  network or protocol error

Rules this file follows, and will not break:

  * It never bypasses a CAPTCHA, login wall, paywall or rate limit.
  * It never claims external humanisation happened unless an external service
    returned text that passed verification.
  * It refuses to run an external provider unless HUMANIZER_CONSENT=yes is set,
    because you must confirm the service permits automated use.
  * If the refined text loses a number, a link, a heading or the primary
    keyword, the output is thrown away and the original is kept.

Usage:
  python3 pipeline/humanizer.py content/posts/foo.md
  HUMANIZER_PROVIDER=http HUMANIZER_URL=https://... HUMANIZER_CONSENT=yes \
    python3 pipeline/humanizer.py --all
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parent))
import editorial  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
LOG = ROOT / "data/humanizer_log.jsonl"

BLOCK_MARKERS = [
    "captcha", "recaptcha", "hcaptcha", "cloudflare", "are you a robot",
    "verify you are human", "sign in to continue", "log in to continue",
    "subscribe to continue", "payment required", "upgrade to continue",
    "rate limit", "too many requests", "access denied",
]


def split(text: str) -> tuple[dict, str, str]:
    if not text.startswith("---"):
        return {}, text, ""
    end = text.find("\n---", 3)
    if end < 0:
        return {}, text, ""
    raw = text[3:end]
    data = yaml.safe_load(raw) or {}
    return data, text[end + 4 :].strip(), raw


def write(path: Path, data: dict, body: str) -> None:
    fm = yaml.dump(data, sort_keys=False, allow_unicode=True, width=100)
    path.write_text(f"---\n{fm}---\n\n{body}\n", encoding="utf-8")


def fingerprint(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def facts(text: str) -> dict:
    return {
        "numbers": set(re.findall(r"\d+(?:[.,]\d+)?", text)),
        "links": set(re.findall(r"\]\(([^)]+)\)", text)),
        "headings": [h.strip() for h in re.findall(r"^#{2,3}\s+(.+)$", text, re.M)],
    }


def verify(original: str, revised: str, keyword: str = "") -> tuple[bool, list[str]]:
    """Meaning-preservation check. Returns (ok, reasons)."""
    problems: list[str] = []
    a, b = facts(original), facts(revised)

    lost_numbers = a["numbers"] - b["numbers"]
    if lost_numbers:
        problems.append(f"numbers lost: {sorted(lost_numbers)[:6]}")
    lost_links = a["links"] - b["links"]
    if lost_links:
        problems.append(f"links lost: {sorted(lost_links)[:4]}")
    if a["headings"] != b["headings"]:
        problems.append(f"headings changed ({len(a['headings'])} -> {len(b['headings'])})")

    ratio = len(revised.split()) / max(1, len(original.split()))
    if ratio < 0.65:
        problems.append(f"content shrank to {ratio:.0%} of the original")
    if ratio > 1.6:
        problems.append(f"content grew to {ratio:.0%} of the original")

    if keyword:
        low = revised.lower()
        stop = {"a", "an", "the", "to", "of", "for", "and", "in", "on", "how", "is", "it"}
        parts = [w for w in re.findall(r"[a-z0-9]+", keyword.lower()) if w not in stop]
        if parts and not all(p in low for p in parts):
            problems.append(f"primary keyword lost: '{keyword}'")

    return (not problems), problems


def call_external(text: str) -> tuple[str | None, str, str]:
    """Returns (text_or_None, status, detail)."""
    url = os.environ.get("HUMANIZER_URL", "").strip()
    key = os.environ.get("HUMANIZER_API_KEY", "").strip()
    field = os.environ.get("HUMANIZER_FIELD", "text")

    if os.environ.get("HUMANIZER_CONSENT", "").lower() not in ("yes", "true", "1"):
        return None, "blocked_by_service", (
            "HUMANIZER_CONSENT is not set. Confirm the provider's terms allow automated use, then set it."
        )
    if not url:
        return None, "not_run", "HUMANIZER_URL not set"

    body = json.dumps({field: text}).encode()
    headers = {"Content-Type": "application/json", "User-Agent": "HoneAndSeasonEditorial/1.0"}
    if key:
        headers["Authorization"] = f"Bearer {key}"

    try:
        req = urllib.request.Request(url, data=body, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=60) as r:
            payload = r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "replace")[:300].lower()
        if e.code in (401, 402, 403, 429) or any(m in detail for m in BLOCK_MARKERS):
            return None, "blocked_by_service", f"HTTP {e.code}: service requires access we will not bypass"
        return None, "failed", f"HTTP {e.code}"
    except Exception as exc:  # network, DNS, timeout
        return None, "failed", str(exc)[:200]

    low = payload.lower()
    if any(m in low for m in BLOCK_MARKERS):
        return None, "blocked_by_service", "response contained a login/CAPTCHA/payment marker"

    try:
        data = json.loads(payload)
        for k in ("text", "output", "result", "humanized", "content"):
            if isinstance(data.get(k), str) and len(data[k]) > 50:
                return data[k], "completed_external", "accepted from JSON response"
    except json.JSONDecodeError:
        if len(payload) > 200 and "<html" not in low:
            return payload, "completed_external", "accepted plain-text response"

    return None, "failed", "response did not contain usable text"


def process(path: Path, provider: str) -> dict:
    data, body, _ = split(path.read_text(encoding="utf-8"))
    keyword = (data.get("primary_keyword") or "").lower()
    before = fingerprint(body)
    record = {
        "file": path.name,
        "at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "provider": provider,
        "input_fingerprint": before,
        "status": "not_run",
        "detail": "",
    }

    if provider == "local":
        revised, changes = editorial.apply_rewrites(body)
        stats = editorial.report(body)
        if revised != body:
            ok, reasons = verify(body, revised, keyword)
            if ok:
                write(path, data, revised)
                record.update(status="completed_local", detail=f"{len(changes)} rewrite(s); {stats['verdict']}")
            else:
                record.update(status="rejected_meaning_drift", detail="; ".join(reasons))
        else:
            record.update(status="completed_local", detail="no safe rewrites; text already clean")

    elif provider == "http":
        revised, status, detail = call_external(body)
        if revised:
            ok, reasons = verify(body, revised, keyword)
            if ok:
                write(path, data, revised.strip())
                record.update(status="completed_external", detail=detail)
            else:
                record.update(status="rejected_meaning_drift", detail="; ".join(reasons))
        else:
            record.update(status=status, detail=detail)

    else:
        record.update(status="not_run", detail="no provider configured")

    record["output_fingerprint"] = fingerprint(
        split(path.read_text(encoding="utf-8"))[1]
    )

    # persist an honest record in the frontmatter
    data, body, _ = split(path.read_text(encoding="utf-8"))
    data.setdefault("editorial", {})
    if not isinstance(data["editorial"], dict):
        data["editorial"] = {}
    data["editorial"]["humanizer"] = {
        "provider": provider,
        "status": record["status"],
        "detail": record["detail"][:200],
        "at": record["at"],
    }
    write(path, data, body)

    LOG.parent.mkdir(parents=True, exist_ok=True)
    with LOG.open("a", encoding="utf-8") as f:
        f.write(json.dumps(record) + "\n")

    print(f"{path.name:<48} {record['status']:<24} {record['detail'][:70]}")
    return record



QUEUE_DIR = ROOT / "data/humanizer_queue"
QUEUE_MANIFEST = QUEUE_DIR / "manifest.json"


def cmd_queue(targets: list[Path]) -> int:
    """Write one paste-ready file per article for manual processing on any humanizer site.

    This exists because every legitimate free humanizer blocks automation with a
    CAPTCHA, a login, or a paywall. Rather than pretend otherwise, the queue hands
    you the exact text to paste and takes back the result.
    """
    QUEUE_DIR.mkdir(parents=True, exist_ok=True)
    manifest = {"generated": datetime.now(timezone.utc).isoformat(timespec="seconds"), "items": []}

    for path in targets:
        data, body, _ = split(path.read_text(encoding="utf-8"))
        slug = path.stem
        out = QUEUE_DIR / f"{slug}.input.txt"
        out.write_text(body.strip() + "\n", encoding="utf-8")
        words = len(body.split())
        manifest["items"].append({
            "slug": slug,
            "title": data.get("title", ""),
            "input_file": out.name,
            "words": words,
            "primary_keyword": data.get("primary_keyword", ""),
            "humanizer_status": (data.get("editorial") or {}).get("humanizer", {}).get("status", "not_run"),
        })
        print(f"{slug:<48} {words:>5} words -> {out.name}")

    QUEUE_MANIFEST.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    (QUEUE_DIR / "README.md").write_text(
        "# Humanizer queue\n\n"
        "Each `.input.txt` file holds one article body, ready to paste into a humanizer.\n\n"
        "1. Open your chosen service in a browser and sign in if required.\n"
        "2. Paste the contents of one `.input.txt` file.\n"
        "3. Complete any CAPTCHA yourself. That is why this step is manual.\n"
        "4. Copy the humanised text into a new file, e.g. `results/<slug>.txt`.\n"
        "5. Import it:\n\n"
        "```\n"
        "python3 pipeline/humanizer.py import <slug> data/humanizer_queue/results/<slug>.txt \\\n"
        "  --service \"Name of service used\"\n"
        "```\n\n"
        "The import runs the meaning-preservation check. If the service dropped a number,\n"
        "a link, a heading or the primary keyword, the output is rejected and the article\n"
        "is left untouched. Nothing is marked as humanised unless it passed.\n",
        encoding="utf-8",
    )
    print(f"\n{len(targets)} file(s) queued in {QUEUE_DIR.relative_to(ROOT)}/")
    print("See data/humanizer_queue/README.md for the import command.")
    return 0


def cmd_import(slug: str, result_file: Path, service: str) -> int:
    path = ROOT / "content/posts" / f"{slug}.md"
    if not path.exists():
        print(f"no such post: {path}")
        return 1
    if not result_file.exists():
        print(f"no such result file: {result_file}")
        return 1

    data, body, _ = split(path.read_text(encoding="utf-8"))
    keyword = (data.get("primary_keyword") or "").lower()
    revised = result_file.read_text(encoding="utf-8").strip()

    if len(revised.split()) < len(body.split()) * 0.6:
        print(f"REJECTED: output is {len(revised.split())} words vs {len(body.split())} original. "
              "More than 40% was lost.")
        status, detail = "rejected_meaning_drift", "output far shorter than source"
    else:
        ok, reasons = verify(body, revised, keyword)
        status = "completed_external" if ok else "rejected_meaning_drift"
        detail = f"service={service}; " + ("passed meaning check" if ok else "; ".join(reasons))
        if ok:
            write(path, data, revised)

    data, body, _ = split(path.read_text(encoding="utf-8"))
    data.setdefault("editorial", {})
    if not isinstance(data["editorial"], dict):
        data["editorial"] = {}
    data["editorial"]["humanizer"] = {
        "provider": service,
        "status": status,
        "detail": detail[:200],
        "at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    write(path, data, body)

    LOG.parent.mkdir(parents=True, exist_ok=True)
    with LOG.open("a", encoding="utf-8") as f:
        f.write(json.dumps({"file": path.name, "provider": service, "status": status,
                            "detail": detail, "at": data["editorial"]["humanizer"]["at"]}) + "\n")

    print(f"{slug:<48} {status:<24} {detail[:70]}")
    return 0 if status == "completed_external" else 2


def main() -> int:
    argv = sys.argv[1:]

    if argv and argv[0] == "queue":
        targets = sorted((ROOT / "content/posts").glob("*.md"))
        if len(argv) > 1:
            targets = [ROOT / "content/posts" / f"{a}.md" for a in argv[1:]]
        return cmd_queue(targets)

    if argv and argv[0] == "import":
        if len(argv) < 3:
            print("usage: humanizer.py import <slug> <result-file> [--service NAME]")
            return 1
        service = "unspecified"
        if "--service" in argv:
            service = argv[argv.index("--service") + 1]
        return cmd_import(argv[1], Path(argv[2]), service)

    provider = os.environ.get("HUMANIZER_PROVIDER", "local" if "--apply" in argv else "none").lower()
    args = [a for a in argv if not a.startswith("-")]
    targets = sorted((ROOT / "content/posts").glob("*.md")) if "--all" in argv else [Path(a) for a in args]
    if not targets:
        print(__doc__)
        return 1
    print(f"Provider: {provider}\n")
    for path in targets:
        process(path, provider)
    return 0


if __name__ == "__main__":
    sys.exit(main())
