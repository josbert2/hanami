#!/usr/bin/env bash
# Adds Workspaces to the GNOME app grid / dock: a launcher in ~/.local/share/applications and the icon in hicolor.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
ELECTRON="$DIR/node_modules/electron/dist/electron"
[ -x "$ELECTRON" ] || { echo "Falta Electron: pnpm --filter @react-scan/workspaces-linux install" >&2; exit 1; }

ICON_DIR="$HOME/.local/share/icons/hicolor/256x256/apps"
mkdir -p "$ICON_DIR" "$HOME/.local/share/applications"
cp "$DIR/icons/icon.png" "$ICON_DIR/workspaces-lens.png"

# Ubuntu blocks the user namespaces Chromium's sandbox needs: without the AppArmor profile from enable-sandbox.sh the
# app runs --no-sandbox (it only loads localhost; other links open in the browser).
SANDBOX_FLAG="--no-sandbox"
[ -f /etc/apparmor.d/workspaces-lens-electron ] && SANDBOX_FLAG=""
cat > "$HOME/.local/share/applications/workspaces-lens.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Workspaces
Comment=Sesiones de Claude por proyecto
Exec="$ELECTRON" $SANDBOX_FLAG --class=workspaces-lens "$DIR" %U
Icon=workspaces-lens
Terminal=false
Categories=Development;
StartupWMClass=workspaces-lens
StartupNotify=true
DESKTOP

update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true
gtk-update-icon-cache -q "$HOME/.local/share/icons/hicolor" 2>/dev/null || true
"$DIR/scripts/bind-shortcut.sh" "\"$ELECTRON\" $SANDBOX_FLAG --class=workspaces-lens \"$DIR\" --toggle"
echo "Listo: Workspaces aparece en las aplicaciones."
