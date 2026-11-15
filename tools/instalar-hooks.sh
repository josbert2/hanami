#!/usr/bin/env bash
# Instala (una vez por PC) los hooks de git que mantienen el lens de Wasin al día:
# después de cada pull y de cada commit que toque packages/scan se reconstruye y
# se copia a relay en segundo plano. El log queda en /tmp/lens-a-relay.log.
set -euo pipefail

LENS_DIR="$(cd "$(dirname "$0")/.." && pwd)"
HOOKS_DIR="$(git -C "$LENS_DIR" rev-parse --git-path hooks)"
case "$HOOKS_DIR" in /*) ;; *) HOOKS_DIR="$LENS_DIR/$HOOKS_DIR" ;; esac
mkdir -p "$HOOKS_DIR"

for hook in post-merge post-commit post-rewrite; do
  cat > "$HOOKS_DIR/$hook" <<HOOK
#!/usr/bin/env bash
# Instalado por tools/instalar-hooks.sh: reconstruye el lens y lo copia a relay.
cd "\$(git rev-parse --show-toplevel)"
if [ "$hook" = post-commit ] && ! git diff-tree --no-commit-id --name-only -r HEAD | grep -q '^packages/scan/'; then
  exit 0
fi
echo "Lens: actualizando relay en segundo plano (log en /tmp/lens-a-relay.log)"
nohup ./tools/actualizar-relay.sh > /tmp/lens-a-relay.log 2>&1 &
HOOK
  chmod +x "$HOOKS_DIR/$hook"
done
echo "Hooks instalados en $HOOKS_DIR."
