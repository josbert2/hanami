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

## Respaldo

Los datos viven en dos volúmenes: `lens-sync_mysql` (registros y PCs) y `lens-sync_blobs` (adjuntos).

```bash
docker compose exec mysql sh -c 'mysqldump -ulens_sync -p"$MYSQL_PASSWORD" lens_sync' > lens-sync-$(date +%F).sql
```
