#!/bin/bash
# Fills public/downloads/ for the landing's download buttons: the new-tab extension .zip and, if they are built
# (pnpm --filter @react-scan/workspaces-linux dist), the Linux desktop app's .deb, AppImage and
# latest-linux.yml.
set -euo pipefail
lens_sync_dir="$(cd "$(dirname "$0")/.." && pwd)"
downloads_dir="$lens_sync_dir/public/downloads"
desktop_dist="$lens_sync_dir/../workspaces-linux/dist"
index="$lens_sync_dir/public/index.html"

zip_path=$(bash "$lens_sync_dir/../lens-newtab/scripts/pack.sh" "$downloads_dir")
zip_name=$(basename "$zip_path")
if ! grep -q "/downloads/$zip_name" "$index"; then
  echo "Ojo: public/index.html no enlaza /downloads/$zip_name (¿cambió la versión del manifest?)" >&2
  exit 1
fi

for package in "$desktop_dist"/workspaces-lens_*_amd64.deb "$desktop_dist"/workspaces-lens-*-x86_64.AppImage; do
  [ -f "$package" ] || { echo "Falta $package: corre pnpm --filter @react-scan/workspaces-linux dist" >&2; exit 1; }
  name=$(basename "$package")
  if ! grep -q "/downloads/$name" "$index"; then
    echo "Ojo: public/index.html no enlaza /downloads/$name (¿cambió la versión de workspaces-linux?)" >&2
    exit 1
  fi
  cp "$package" "$downloads_dir/"
done
# The installed app (electron-updater) reads it to find a newer version next to the packages.
[ -f "$desktop_dist/latest-linux.yml" ] || { echo "Falta $desktop_dist/latest-linux.yml: vuelve a correr el dist" >&2; exit 1; }
cp "$desktop_dist/latest-linux.yml" "$downloads_dir/"
echo "Listo: $(ls "$downloads_dir" | tr '\n' ' ')"
