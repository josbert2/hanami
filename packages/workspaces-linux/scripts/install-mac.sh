#!/usr/bin/env bash
# Builds Workspaces.app for this Mac and puts it in /Applications (or ~/Applications if that isn't writable).
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$DIR"
npx electron-builder --mac dir
APP="$(find dist -maxdepth 2 -name 'Workspaces.app' -type d | head -n 1)"
[ -n "$APP" ] || { echo "No salió Workspaces.app en dist/" >&2; exit 1; }
TARGET="/Applications"
[ -w "$TARGET" ] || { TARGET="$HOME/Applications"; mkdir -p "$TARGET"; }
osascript -e 'quit app "Workspaces"' 2>/dev/null || true
rm -rf "$TARGET/Workspaces.app"
ditto "$APP" "$TARGET/Workspaces.app"
echo "Listo: $TARGET/Workspaces.app"
