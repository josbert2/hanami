#!/bin/bash
# Copies the mochi-lens bar that Workspaces uses (the release pinned in workspaces-next) next to the extension, as
# lens-toolbar.js, for «Mochi Lens en este sitio». Run it after bumping mochi-lens there.
set -euo pipefail
cd "$(dirname "$0")/.."
cp -L ../workspaces-next/node_modules/mochi-lens/dist/auto.global.js lens-toolbar.js
echo "mochi-lens $(node -p "require('../workspaces-next/node_modules/mochi-lens/package.json').version") copiado a lens-toolbar.js"
