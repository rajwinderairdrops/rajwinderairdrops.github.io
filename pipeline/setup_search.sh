#!/usr/bin/env bash
# Switch on Search Console verification and free analytics for the live site.
#
#   ./pipeline/setup_search.sh gsc abc123def456...
#   ./pipeline/setup_search.sh ga4 G-XXXXXXXXXX
#   ./pipeline/setup_search.sh cf 0123456789abcdef0123456789abcdef
#   ./pipeline/setup_search.sh gsc abc123... ga4 G-XXXX cf 0123...
#
# The site is generated, so there is no HTML to paste a verification tag into.
# Each value is stored as a repository variable, which the Pages build reads and
# writes into <head> on every page. Re-run with the same key to replace a value,
# or with "off" to remove it.
#
# Cloudflare Web Analytics is the default recommendation: it is cookieless, so it
# needs no consent banner. GA4 sets cookies and does.
set -euo pipefail

# The environment's GITHUB_TOKEN can go stale while the repository remote still
# carries a working token. Prefer the remote token when GH_TOKEN is not set.
if [[ -z "${GH_TOKEN:-}" ]]; then
  GH_TOKEN="$(git remote get-url origin 2>/dev/null | sed -nE 's#.*x-access-token:([^@]+)@.*#\1#p')"
  export GH_TOKEN
fi

if [[ $# -lt 2 ]]; then
  cat >&2 <<'USAGE'
usage: ./pipeline/setup_search.sh <gsc|ga4|cf> <value> [<key> <value> ...]

  gsc   the content value from Search Console's HTML-tag verification method
        (Search Console > Settings > Ownership verification > HTML tag)
  ga4   a GA4 measurement id, G-XXXXXXXXXX (Analytics > Admin > Data streams)
  cf    a Cloudflare Web Analytics beacon token (dash > Analytics > Web Analytics)

Pass "off" as the value to remove a setting.
USAGE
  exit 2
fi

validate() {
  local key="$1" value="$2"
  case "$key" in
    gsc)
      [[ "$value" =~ ^[A-Za-z0-9_-]{20,100}$ ]] || {
        echo "error: a Search Console token is 20+ characters of letters, digits, - or _; got '$value'" >&2
        echo "       copy the content=\"...\" value from the HTML tag, not the whole tag" >&2
        exit 2
      }
      echo "GSC_VERIFICATION"
      ;;
    ga4)
      [[ "$value" =~ ^G-[A-Z0-9]{6,15}$ ]] || {
        echo "error: a GA4 measurement id looks like G-XXXXXXXXXX; got '$value'" >&2
        exit 2
      }
      echo "GA4_ID"
      ;;
    cf)
      [[ "$value" =~ ^[a-f0-9]{16,64}$ ]] || {
        echo "error: a Cloudflare beacon token is 16-64 hex characters; got '$value'" >&2
        exit 2
      }
      echo "CF_WEB_ANALYTICS_TOKEN"
      ;;
    *)
      echo "error: unknown key '$key' (expected gsc, ga4 or cf)" >&2
      exit 2
      ;;
  esac
}

# Validate every argument before touching GitHub, so a typo fails fast and clean.
PAIRS=()
while [[ $# -ge 1 ]]; do
  key="${1:-}"; value="${2:-}"
  [[ -n "$value" ]] || { echo "error: '$key' needs a value" >&2; exit 2; }
  if [[ "$value" != "off" ]]; then
    validate "$key" "$value" >/dev/null
  else
    [[ "$key" =~ ^(gsc|ga4|cf)$ ]] || { echo "error: unknown key '$key'" >&2; exit 2; }
  fi
  PAIRS+=("$key" "$value"); shift 2
done

REPO="$(gh repo view --json nameWithOwner -q .nameWithOwner)"

for ((i = 0; i < ${#PAIRS[@]}; i += 2)); do
  key="${PAIRS[i]}"; value="${PAIRS[i+1]}"
  var="$(validate "$key" "$value")"
  if [[ "$value" == "off" ]]; then
    gh variable delete "$var" --repo "$REPO" >/dev/null 2>&1 || true
    echo "removed $var"
  else
    gh variable set "$var" --body "$value" --repo "$REPO"
    echo "set $var on $REPO"
  fi
done

gh workflow run pages.yml --repo "$REPO" >/dev/null
echo
echo "Redeploy started. In about two minutes, confirm what landed:"
cat <<'CHECK'
  curl -s https://rajwinderairdrops.github.io/ | grep -E 'google-site-verification|googletagmanager|cloudflareinsights'
  curl -s https://rajwinderairdrops.github.io/sitemap.xml | head -5
  curl -s https://rajwinderairdrops.github.io/robots.txt
CHECK
echo
echo "Then, once Search Console accepts the verification:"
echo "  Sitemaps > add sitemap > sitemap.xml"
echo "  URL Inspection > paste a page > Request indexing (2-3 pages a day is enough)"
