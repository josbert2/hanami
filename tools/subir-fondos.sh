#!/usr/bin/env bash
# Sube los fondos animados del modo ausente al VPS (sync.josbert.dev/fondos) con su índice fondos.json: las otras PCs
# bajan solas los que les falten. Nunca borra nada del servidor.
set -euo pipefail
FONDOS="${FONDOS:-$HOME/.local/share/lens-workspaces/fondos}"
DESTINO="root@169.58.238.12:/opt/lens-sync/public/fondos/"
SSH="ssh -i $HOME/.ssh/vault_vps -o IdentitiesOnly=yes -o BatchMode=yes"
cd "$FONDOS"
python3 - <<'PY' > /tmp/fondos.json
import os, json, hashlib
videos = []
for categoria in sorted(os.listdir(".")):
    if not os.path.isdir(categoria):
        continue
    for nombre in sorted(os.listdir(categoria)):
        if nombre.endswith((".mp4", ".webm")):
            ruta = os.path.join(categoria, nombre)
            videos.append({"id": f"{categoria}/{nombre}", "size": os.path.getsize(ruta), "sha256": hashlib.sha256(open(ruta, "rb").read()).hexdigest()})
print(json.dumps({"videos": videos}, indent=1))
PY
rsync -a --exclude '*.parcial' -e "$SSH" ./ "$DESTINO"
rsync -a -e "$SSH" /tmp/fondos.json "${DESTINO}fondos.json"
echo "Fondos subidos: $(grep -c '"id"' /tmp/fondos.json)"
