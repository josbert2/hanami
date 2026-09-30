#!/usr/bin/env bash
# Copia el build de packages/scan al frontend de relay (Wasin). El contenedor de
# Docker solo ve ./frontend, así que un symlink al repo no le sirve: hay que copiar.
set -euo pipefail

LENS_DIR="$(cd "$(dirname "$0")/.." && pwd)"
RELAY_FRONTEND="${RELAY_FRONTEND:-$HOME/root/bookforce/relay/frontend}"
VENDOR_DIR="$RELAY_FRONTEND/vendor/react-scan-lens"
EXCLUDE_FILE="$RELAY_FRONTEND/../.git/info/exclude"

if [ ! -f "$LENS_DIR/packages/scan/dist/index.mjs" ]; then
  echo "Falta packages/scan/dist: corre 'pnpm --filter react-scan dev' primero." >&2
  exit 1
fi

NEWEST_SOURCE=$(find "$LENS_DIR/packages/scan/src" -type f -printf '%T@\n' | sort -n | tail -1 | cut -d. -f1)
BUILD_TIME=$(stat -c %Y "$LENS_DIR/packages/scan/dist/index.mjs")
if [ "$NEWEST_SOURCE" -gt "$BUILD_TIME" ]; then
  echo "Ojo: el build es más viejo que el código (el watch de packages/scan se colgó)." >&2
  echo "Reinícialo con 'pnpm --filter react-scan dev' y vuelve a correr este script." >&2
  exit 1
fi

mkdir -p "$VENDOR_DIR"
# --inplace keeps the same inode, so the Vite watcher inside the container keeps seeing the file change.
rsync -a --inplace --delete "$LENS_DIR/packages/scan/dist/" "$VENDOR_DIR/dist/"
cp "$LENS_DIR/packages/scan/package.json" "$VENDOR_DIR/package.json"

if [ -f "$EXCLUDE_FILE" ] && ! grep -qx "frontend/vendor/react-scan-lens/" "$EXCLUDE_FILE"; then
  echo "frontend/vendor/react-scan-lens/" >> "$EXCLUDE_FILE"
fi

echo "react-scan-lens copiado a $VENDOR_DIR ($(date +%H:%M:%S)). Recarga Wasin con Ctrl+Shift+R."
