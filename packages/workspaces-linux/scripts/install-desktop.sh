#!/usr/bin/env bash
# Adds Workspaces to the GNOME app grid / dock: a launcher in ~/.local/share/applications and the icon in hicolor.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
ELECTRON="$DIR/node_modules/electron/dist/electron"
[ -x "$ELECTRON" ] || { echo "Falta Electron: pnpm --filter @react-scan/workspaces-linux install" >&2; exit 1; }

ICON_DIR="$HOME/.local/share/icons/hicolor/256x256/apps"
mkdir -p "$ICON_DIR" "$HOME/.local/share/applications"
cp "$DIR/icons/icon.png" "$ICON_DIR/workspaces-lens.png"

# --no-sandbox: Ubuntu blocks Chromium's SUID sandbox for binaries outside /opt; the window only loads localhost.
cat > "$HOME/.local/share/applications/workspaces-lens.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Workspaces
Comment=Sesiones de Claude por proyecto
Exec="$ELECTRON" --no-sandbox --class=workspaces-lens "$DIR" %U
Icon=workspaces-lens
Terminal=false
Categories=Development;
StartupWMClass=workspaces-lens
StartupNotify=true
DESKTOP

update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true
gtk-update-icon-cache -q "$HOME/.local/share/icons/hicolor" 2>/dev/null || true
echo "Listo: Workspaces aparece en las aplicaciones."
