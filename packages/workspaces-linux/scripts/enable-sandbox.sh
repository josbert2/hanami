#!/usr/bin/env bash
# Ubuntu 24+ blocks unprivileged user namespaces, so Chromium's sandbox can't start and the app runs --no-sandbox.
# This AppArmor profile (same shape as Ubuntu's own for VS Code and Chrome) lets Electron create them; afterwards the
# launcher is rewritten without --no-sandbox. Needs root once.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
ELECTRON="$(readlink -f "$DIR/node_modules/electron/dist/electron")"
# Any Electron version pnpm installs for this repo (the path carries electron@<version>).
PATTERN="$(echo "$ELECTRON" | sed -E 's#electron@[^/]+#electron@*#')"
PROFILE=/etc/apparmor.d/workspaces-lens-electron

# From a terminal it asks with sudo; without one (an agent, the app) GNOME's password dialog comes up through pkexec.
AS_ROOT=sudo
[ -t 0 ] || AS_ROOT=pkexec
DRAFT="$(mktemp)"
cat > "$DRAFT" <<PROFILE
abi <abi/4.0>,
include <tunables/global>

profile workspaces-lens-electron $PATTERN flags=(unconfined) {
  userns,

  include if exists <local/workspaces-lens-electron>
}
PROFILE
$AS_ROOT sh -c "install -m 644 '$DRAFT' '$PROFILE' && apparmor_parser -r '$PROFILE'"
rm -f "$DRAFT"
echo "Perfil cargado: $PROFILE"
bash "$DIR/scripts/install-desktop.sh"
