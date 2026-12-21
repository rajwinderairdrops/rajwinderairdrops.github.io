#!/usr/bin/env bash
# Deploy the built site to Cloudflare Pages.
#
# Requires a Cloudflare API token with the "Cloudflare Pages: Edit" permission:
#   export CLOUDFLARE_API_TOKEN=...      (never commit this)
#   export CLOUDFLARE_ACCOUNT_ID=...     (from the dashboard URL)
#
# Usage: ./scripts/deploy.sh [project-name]
set -euo pipefail

PROJECT="${1:-hone-and-season}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
  echo "CLOUDFLARE_API_TOKEN is not set." >&2
  echo "Create one at https://dash.cloudflare.com/profile/api-tokens with the" >&2
  echo "'Cloudflare Pages: Edit' permission, then export it and re-run." >&2
  exit 1
fi

cd "$ROOT"
echo "==> Building"
node site/build.mjs

echo "==> Checking the build is deployable"
python3 pipeline/quality_gate.py >/dev/null || { echo "Quality gate failed; not deploying." >&2; exit 1; }

echo "==> Deploying dist/ to Cloudflare Pages project '$PROJECT'"
npx --yes wrangler@latest pages deploy dist --project-name="$PROJECT" --commit-dirty=true
