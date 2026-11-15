#!/usr/bin/env bash
# Deja el lens de Wasin al día en un solo paso: construye packages/scan y lo copia
# al frontend de relay con sync-to-relay.sh. Lo corren solos los hooks de git que
# instala tools/instalar-hooks.sh (después de un pull y de un commit), así que a
# mano sólo hace falta la primera vez en una PC nueva.
set -euo pipefail

LENS_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$LENS_DIR"

# Busca el frontend de relay donde suele estar si no viene en RELAY_FRONTEND.
if [ -z "${RELAY_FRONTEND:-}" ]; then
  for d in "$HOME/root/bookforce/relay/frontend" "$HOME/root/bookforce/wasin/frontend" "$HOME/relay/frontend" "$HOME/wasin/frontend"; do
    [ -d "$d" ] && RELAY_FRONTEND="$d" && break
  done
fi
if [ -z "${RELAY_FRONTEND:-}" ]; then
  echo "No encontré el frontend de relay: corre con RELAY_FRONTEND=/ruta/a/relay/frontend." >&2
  exit 1
fi
export RELAY_FRONTEND

[ -d node_modules ] || pnpm install
pnpm --filter react-scan build
./tools/sync-to-relay.sh
