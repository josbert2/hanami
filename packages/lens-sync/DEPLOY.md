# Lens Sync en el VPS

Servidor: Contabo `169.58.238.12` (el de `notes.josbert.dev`). Dominio: `sync.josbert.dev` (registro A en Cloudflare,
**DNS only**, hacia `169.58.238.12`). Corre en Docker (MySQL 8 + la API); convive con EdgeNotes y no toca
`obsidian-mcp` (8443). La API solo escucha en `127.0.0.1:8097` (el 8090 lo usa wishlist) y MySQL no se publica: nginx pone el HTTPS delante.

## Primera vez

```bash
# desde la PC
rsync -a --exclude node_modules --exclude .env packages/lens-sync/ root@169.58.238.12:/opt/lens-sync/
# en el VPS
cd /opt/lens-sync
cp .env.example .env   # y poner dos contraseñas: openssl rand -base64 24
docker compose up -d --build
cp deploy/sync.josbert.dev.nginx /etc/nginx/sites-available/sync.josbert.dev
ln -s /etc/nginx/sites-available/sync.josbert.dev /etc/nginx/sites-enabled/ && nginx -t && systemctl reload nginx
certbot --nginx -d sync.josbert.dev
# token de la primera PC (se muestra una sola vez)
docker compose exec api node server.mjs add-device "PC Jos"
```

Ese token va en Workspaces → Ajustes → Sincronizar. Las demás PCs se vinculan desde ahí («Vincular otra PC»).

## Actualizar

```bash
rsync -a --exclude node_modules --exclude .env packages/lens-sync/ root@169.58.238.12:/opt/lens-sync/
ssh root@169.58.238.12 'cd /opt/lens-sync && docker compose up -d --build api'
```

## Archivos en R2

Con `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID` y `R2_SECRET_ACCESS_KEY` en `/opt/lens-sync/.env` (una clave S3 que solo abra
el bucket `lens-sync`), los archivos nuevos van a R2 en vez del volumen `blobs`. Los viejos se siguen sirviendo desde
disco hasta moverlos:

```sh
# después de actualizar con R2_* en el .env
ssh root@169.58.238.12 'cd /opt/lens-sync && docker compose exec api node migrate-blobs-r2.mjs'          # sube lo que falta
ssh root@169.58.238.12 'cd /opt/lens-sync && docker compose exec api node migrate-blobs-r2.mjs --borrar' # y libera el disco
```

## Landing

La raíz de `sync.josbert.dev` es una página estática (`public/`) para descargar la extensión de nueva pestaña. nginx
la sirve desde `/opt/lens-sync/public`; `/v1/` sigue yendo a la API. El `.zip` no se versiona: lo arma
`deploy/build-landing.sh` (corre `packages/lens-newtab/scripts/pack.sh` con salida `public/downloads/`).

```bash
# desde la PC, en la raíz del repo (los paquetes de la app de escritorio salen de workspaces-linux)
pnpm --filter @react-scan/workspaces-linux dist
packages/lens-sync/deploy/build-landing.sh
rsync -a --delete packages/lens-sync/public/ root@169.58.238.12:/opt/lens-sync/public/
# solo si cambió deploy/sync.josbert.dev.nginx: el archivo del VPS tiene los bloques SSL que agregó certbot, así que
# copia los cambios a mano (root, index y las location) o cópialo entero y vuelve a instalar el certificado:
#   cp deploy/sync.josbert.dev.nginx /etc/nginx/sites-available/sync.josbert.dev
#   certbot install --nginx --cert-name sync.josbert.dev
ssh root@169.58.238.12 'nginx -t && systemctl reload nginx'
```

Si sube la versión en `packages/lens-newtab/manifest.json`, cambia también el enlace `/downloads/lens-newtab-<versión>.zip`
en `public/index.html`; `build-landing.sh` falla si no coinciden.

## Teléfono (relay en vivo)

`relay.mjs` deja que la app de iOS siga en vivo las PCs de la cuenta y les pida cosas (ver el comentario del archivo).
No guarda nada. El SSE manda `X-Accel-Buffering: no`, así que nginx no necesita cambios; `proxy_read_timeout 1800s` ya
alcanza porque hay ping cada 25 s. Se sube como cualquier actualización (el Dockerfile ya copia `relay.mjs`).

## Respaldo

Los datos viven en dos volúmenes: `lens-sync_mysql` (registros y PCs) y `lens-sync_blobs` (adjuntos).

```bash
docker compose exec mysql sh -c 'mysqldump -ulens_sync -p"$MYSQL_PASSWORD" lens_sync' > lens-sync-$(date +%F).sql
```
