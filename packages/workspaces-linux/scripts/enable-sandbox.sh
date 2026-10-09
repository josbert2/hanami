#!/usr/bin/env bash
# Ubuntu 24+ blocks unprivileged user namespaces, so Chromium's sandbox can't start and the app runs --no-sandbox.
# This AppArmor profile (same shape as Ubuntu's own for VS Code and Chrome) lets Electron create them; afterwards the
# launcher is rewritten without --no-sandbox. Needs sudo once.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
ELECTRON="$(readlink -f "$DIR/node_modules/electron/dist/electron")"
# Any Electron version pnpm installs for this repo (the path carries electron@<version>).
PATTERN="$(echo "$ELECTRON" | sed -E 's#electron@[^/]+#electron@*#')"
PROFILE=/etc/apparmor.d/workspaces-lens-electron

sudo tee "$PROFILE" > /dev/null <<PROFILE
abi <abi/4.0>,
include <tunables/global>

profile workspaces-lens-electron $PATTERN flags=(unconfined) {
  userns,

  include if exists <local/workspaces-lens-electron>
}
PROFILE
sudo apparmor_parser -r "$PROFILE"
echo "Perfil cargado: $PROFILE"
bash "$DIR/scripts/install-desktop.sh"
