# Captura Cloud en el VPS

Backend de cuentas y enlaces para compartir de Captura: MySQL 8 + la API (Node 24), en Docker. Los archivos compartidos quedan en el volumen `files` del servidor. La API escucha solo en `127.0.0.1:8098` y MySQL no se publica: nginx pone el HTTPS delante. Los enlaces son `https://captura.josbert.dev/s/<código>`.

**Pendiente de confirmar antes de desplegar:** el servidor (¿el Contabo `169.58.238.12`, junto a Lens Sync y EdgeNotes?) y que el puerto `8098` esté libre (`ss -ltnp | grep 8098`).

## Primera vez

```bash
# DNS: registro A captura.josbert.dev → IP del VPS (Namecheap)
# desde la PC
rsync -a --exclude node_modules --exclude .env packages/captura-cloud/ root@<VPS>:/opt/captura-cloud/
# en el VPS
cd /opt/captura-cloud
cp .env.example .env   # dos contraseñas: openssl rand -base64 24
docker compose -p captura up -d --build
cp deploy/captura.josbert.dev.nginx /etc/nginx/sites-available/captura.josbert.dev
ln -s /etc/nginx/sites-available/captura.josbert.dev /etc/nginx/sites-enabled/ && nginx -t && systemctl reload nginx
certbot --nginx -d captura.josbert.dev
# la primera cuenta (muestra una contraseña temporal)
docker compose -p captura exec api node server.mjs add-user correo@dominio
```

Con `CAPTURA_ALLOW_SIGNUP=true` en `.env` también se pueden crear cuentas desde la app (Base → Ajustes → Cuenta).

## Actualizar

```bash
rsync -a --exclude node_modules --exclude .env packages/captura-cloud/ root@<VPS>:/opt/captura-cloud/
ssh root@<VPS> 'cd /opt/captura-cloud && docker compose -p captura up -d --build api'
```

## Comandos

```bash
docker compose -p captura exec api node server.mjs users
docker compose -p captura exec api node server.mjs reset-password correo@dominio
```
