#!/usr/bin/env bash
# GNOME custom keybindings for the app: GNOME on Wayland doesn't let apps grab global keys, so each shortcut runs the
# app with an argument and the running window gets it.
#   Ctrl+Alt+W      --toggle   shows or hides Workspaces
#   Super+Shift+S   --capture  takes a screenshot (GNOME's picker) and opens it in the editor
# Usage: bind-shortcut.sh [command]   (default: the installed package's `workspaces-lens`)
set -euo pipefail
COMMAND="${1:-workspaces-lens}"
SCHEMA="org.gnome.settings-daemon.plugins.media-keys"
command -v gsettings >/dev/null || { echo "Sin gsettings: asigna los atajos a mano a «$COMMAND --toggle» y «$COMMAND --capture»." >&2; exit 0; }

bind() {
  local slug="$1" name="$2" binding="$3" argument="$4"
  local key_path="/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/$slug/"
  local current updated
  current="$(gsettings get "$SCHEMA" custom-keybindings)"
  updated="$(python3 -c '
import ast, sys
current, path = sys.argv[1], sys.argv[2]
paths = [] if current.startswith("@as") else ast.literal_eval(current)
if path not in paths: paths.append(path)
print(str(paths))
' "$current" "$key_path")"
  gsettings set "$SCHEMA" custom-keybindings "$updated"
  gsettings set "$SCHEMA.custom-keybinding:$key_path" name "$name"
  # As a GVariant string literal: a bare command starting with a quote would be read as an expression.
  gsettings set "$SCHEMA.custom-keybinding:$key_path" command "$(python3 -c 'import sys; print(repr(sys.argv[1]))' "$COMMAND $argument")"
  gsettings set "$SCHEMA.custom-keybinding:$key_path" binding "$binding"
}

bind workspaces-lens "Workspaces" "<Control><Alt>w" "--toggle"
bind workspaces-lens-capture "Workspaces · Capturar pantalla" "<Super><Shift>s" "--capture"
echo "Listo: Ctrl+Alt+W muestra u oculta Workspaces y Super+Shift+S captura la pantalla."
