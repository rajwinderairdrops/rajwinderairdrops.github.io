#!/usr/bin/env bash
# Switch AdSense on for the live site.
#
#   ./pipeline/setup_adsense.sh ca-pub-1234567890123456
#   ./pipeline/setup_adsense.sh ca-pub-1234567890123456 1234567890 1234567891 1234567892
#
# Arguments after the client id are optional ad unit ids, in the order
# top, mid, end. Anything you leave out simply does not render.
#
# The site is generated, so there is no HTML to paste into: the snippet AdSense
# gives you goes in <head> on every page, and this script is how that happens
# across all of them without editing ninety files.
set -euo pipefail

CLIENT="${1:-}"
if [[ -z "$CLIENT" ]]; then
  echo "usage: $0 ca-pub-XXXXXXXXXXXXXXXX [top_slot] [mid_slot] [end_slot]" >&2
  exit 2
fi
if [[ ! "$CLIENT" =~ ^ca-pub-[0-9]{16}$ ]]; then
  echo "error: expected ca-pub- followed by 16 digits, got '$CLIENT'" >&2
  exit 2
fi

REPO="$(gh repo view --json nameWithOwner -q .nameWithOwner)"

gh variable set ADSENSE_CLIENT --body "$CLIENT" --repo "$REPO"
echo "set ADSENSE_CLIENT on $REPO"

set_slot() {
  local name="$1" value="${2:-}" var="$3"
  if [[ -n "$value" ]]; then
    gh variable set "$var" --body "$value" --repo "$REPO"
    echo "set $var = $value"
  else
    gh variable delete "$var" --repo "$REPO" >/dev/null 2>&1 || true
    echo "$name slot not supplied, that placement stays off"
  fi
}

set_slot top   "${2:-}" ADSENSE_SLOT_TOP
set_slot mid   "${3:-}" ADSENSE_SLOT_MID
set_slot end   "${4:-}" ADSENSE_SLOT_END

gh workflow run pages.yml --repo "$REPO" >/dev/null
echo
echo "Redeploy started. In about two minutes:"
echo "  curl -s https://rajwinderairdrops.github.io/ads.txt"
echo "  curl -s https://rajwinderairdrops.github.io/ | grep adsbygoogle"
