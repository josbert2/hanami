#!/bin/bash
# Copies Mochi from Workspaces (packages/workspaces/ui) next to the extension, which has no build: the engine, the
# accessories, the extras (dancing, upload, greeting) and the pet widget. Run it after changing any of them there.
set -euo pipefail
cd "$(dirname "$0")/.."
ui="../workspaces/ui"
cp "$ui/vendor/mochi-engine.js" mochi-engine.js
cp "$ui/vendor/mochi-outfits.js" mochi-outfits.js
cp "$ui/mochi-extras.js" mochi-extras.js
cp "$ui/mochi-pet.js" mochi-pet.js
echo "Mochi sincronizado desde $ui"
