#!/usr/bin/env bash
# Ctrl+Alt+W shows or hides Workspaces from anywhere. GNOME on Wayland doesn't let apps grab global keys, so the
# shortcut is a GNOME custom keybinding that runs the app with --toggle (the running window gets it).
# Usage: bind-shortcut.sh [command]   (default: the installed package's `workspaces-lens --toggle`)
set -euo pipefail
COMMAND="${1:-workspaces-lens --toggle}"
SCHEMA="org.gnome.settings-daemon.plugins.media-keys"
KEY_PATH="/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/workspaces-lens/"
command -v gsettings >/dev/null || { echo "Sin gsettings: asigna el atajo a mano a «$COMMAND»." >&2; exit 0; }

CURRENT="$(gsettings get "$SCHEMA" custom-keybindings)"
UPDATED="$(python3 -c '
import ast, sys
current, path = sys.argv[1], sys.argv[2]
paths = [] if current.startswith("@as") else ast.literal_eval(current)
if path not in paths: paths.append(path)
print(str(paths))
' "$CURRENT" "$KEY_PATH")"
gsettings set "$SCHEMA" custom-keybindings "$UPDATED"
gsettings set "$SCHEMA.custom-keybinding:$KEY_PATH" name "Workspaces"
# As a GVariant string literal: a bare command starting with a quote would be read as an expression.
gsettings set "$SCHEMA.custom-keybinding:$KEY_PATH" command "$(python3 -c 'import sys; print(repr(sys.argv[1]))' "$COMMAND")"
gsettings set "$SCHEMA.custom-keybinding:$KEY_PATH" binding "<Control><Alt>w"
echo "Listo: Ctrl+Alt+W muestra u oculta Workspaces."
