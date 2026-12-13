#!/usr/bin/env bash
# Rebuild public/css/tailwind.css.
# Output is committed because Netlify publishes public/ as-is (no build step).
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || npm ci
npm run build
node inline-css.mjs
echo "built -> $(cd ../../public/css && pwd)/tailwind.css ($(wc -c < ../../public/css/tailwind.css) bytes)"
