#!/bin/bash
# Packs the extension as lens-newtab-<version>.zip (what the landing offers for download).
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p 'require("./manifest.json").version')
out="${1:-dist}/lens-newtab-$version.zip"
mkdir -p "$(dirname "$out")"
rm -f "$out"
zip -qr "$out" manifest.json newtab.html newtab.css newtab.js live.js bg.js background.js mochi-engine.js mochi-outfits.js mochi-extras.js mochi-pet.js number-flow.js bubbles.js add-tab.js focus-ui.js focus-bg.js focus.html focus.js focus.css corner.js corner-bg.js vault.js vault-bg.js lens-inject-bg.js lens-config.js lens-toolbar.js lens-start.js panel.html panel.js panel.css icons native README.md
echo "$out"
