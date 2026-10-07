#!/bin/bash
# Registers the Lens helper so the new-tab extension can start Workspaces («Levantar Workspaces»).
# Run once per PC: packages/lens-newtab/native/install.sh
set -euo pipefail
HOST_NAME="dev.josbert.lens"
EXTENSION_ID="cmjkinhehpgcoakcolnekfnppjcmpmig"
here="$(cd "$(dirname "$0")" && pwd)"
target="$HOME/.local/share/lens-newtab"
mkdir -p "$target"
cp "$here/lens_host.py" "$target/lens_host.py"
chmod +x "$target/lens_host.py"
manifest=$(cat <<JSON
{
  "name": "$HOST_NAME",
  "description": "Levanta Lens Workspaces desde la nueva pestaña",
  "path": "$target/lens_host.py",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$EXTENSION_ID/"]
}
JSON
)
for dir in "$HOME/.config/google-chrome" "$HOME/.config/google-chrome-beta" "$HOME/.config/chromium" "$HOME/.config/BraveSoftware/Brave-Browser" "$HOME/.config/microsoft-edge"; do
  [ -d "$dir" ] || continue
  mkdir -p "$dir/NativeMessagingHosts"
  echo "$manifest" > "$dir/NativeMessagingHosts/$HOST_NAME.json"
  echo "Registrado en $dir"
done
echo "Listo. Recarga la extensión y usa «Levantar Workspaces» cuando esté apagado."
