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
[ -d node_modules ] || pnpm install
pnpm --filter react-scan build

# Sin relay en esta PC queda sólo el build: los proyectos que tienen el lens
# instalado como dependencia local (file:) lo leen directo de packages/scan.
if [ -z "${RELAY_FRONTEND:-}" ]; then
  echo "Lens construido en packages/scan/dist (no hay relay en esta PC, no se copia)."
  exit 0
fi
export RELAY_FRONTEND
./tools/sync-to-relay.sh
