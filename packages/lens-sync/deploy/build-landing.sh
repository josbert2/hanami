#!/bin/bash
# Packs the new-tab extension into public/downloads/ so the landing's download button has its .zip.
set -euo pipefail
lens_sync_dir="$(cd "$(dirname "$0")/.." && pwd)"
downloads_dir="$lens_sync_dir/public/downloads"
zip_path=$(bash "$lens_sync_dir/../lens-newtab/scripts/pack.sh" "$downloads_dir")
zip_name=$(basename "$zip_path")
if ! grep -q "/downloads/$zip_name" "$lens_sync_dir/public/index.html"; then
  echo "Ojo: public/index.html no enlaza /downloads/$zip_name (¿cambió la versión del manifest?)" >&2
  exit 1
fi
echo "Listo: $zip_path"
