#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
mkdir -p dist
rm -f dist/cedo-*.zip

if command -v rsvg-convert >/dev/null 2>&1 && [[ -f icons/icon.svg ]]; then
  for size in 16 32 48 96 128 256 512; do
    rsvg-convert -w "$size" -h "$size" icons/icon.svg -o "icons/icon-$size.png" 2>/dev/null || true
  done
fi

zip -r dist/cedo-firefox.zip \
  manifest.json LICENSE README.md icons src \
  -x "*.git*" -x "*node_modules*" -x "dist/*" -x ".github/*" -x "package.sh"

cp dist/cedo-firefox.zip dist/cedo-edge.zip
echo "Built:"
ls -lh dist/
