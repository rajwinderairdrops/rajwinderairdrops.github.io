#!/usr/bin/env bash
# Push the built site to GitHub Pages. Needs GITHUB_PUSH_TOKEN with Contents: write.
set -euo pipefail
: "${GITHUB_PUSH_TOKEN:?GITHUB_PUSH_TOKEN is not set}"
cd "$(dirname "$0")"
git -c credential.helper= push \
  "https://x-access-token:${GITHUB_PUSH_TOKEN}@github.com/rajwinderairdrops/rajwinderairdrops.github.io.git" main
