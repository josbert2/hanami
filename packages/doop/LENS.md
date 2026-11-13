# Doop dentro de Lens

Copia de [kgoedecke/doop](https://github.com/kgoedecke/doop) (AGPL-3.0, ver LICENSE), con estos cambios propios:

- `server/index.ts`: `server.listen` respeta `LISTEN_HOST` (en `.env` va `127.0.0.1`, para que la API no quede abierta a la red). Reaplicarlo al actualizar.
- Español: catálogo `src/lib/i18n/es/` (traducido de `en/`), `es` en `shared/locales.ts` y en `src/lib/i18n/index.ts`, y `tests/i18n.test.ts` revisa también `es`. `.env` lleva `DEFAULT_LOCALE=es`. Al actualizar, traducir las claves nuevas de `en/` (el test avisa cuáles faltan).
Commit de origen: `58ce5cdec13b8b6c6ded6042eaaef0eaed93879e` (2026-11-05).

- Corre como `lens-doop.service` en http://127.0.0.1:4400 (`bun run dev`, Postgres embebido en `data/pg`).
- Se instala con bun (su propio `bun.lock`); está fuera del workspace de pnpm (`!packages/doop` en pnpm-workspace.yaml).
- Workspaces lo conecta por MCP con una agent key (`dpk_…`): ver `packages/workspaces/doop.mjs`.

Para actualizar: clonar upstream en /tmp, `rsync -a --delete --exclude .git --exclude node_modules --exclude data --exclude .env /tmp/doop/ packages/doop/`,
volver a escribir este LENS.md con el commit nuevo y correr `bun install`.

## App de escritorio (Linux)

Se compila contra el Doop local, no contra doop.design:

```sh
cd desktop && bun install
DOOP_APP_URL=http://localhost:4300 CARGO_BUILD_JOBS=8 bunx tauri build --bundles deb,appimage
```

Parche: `src-tauri/capabilities/default.json` suma `http://localhost:4300` a `remote.urls`, para que la página tenga la IPC del shell (abrir links afuera, arrastrar la ventana). Con `DOOP_APP_URL` propio la app nunca se autoactualiza.

Parche (Linux): sin barra de título nativa. `main.rs` pone `decorations(false)` en Linux; la barra de pestañas (`src/components/DesktopTabs.tsx`, `WindowControls`) dibuja minimizar, maximizar y cerrar, y `ShellDragBar` los muestra también sin sesión. `hasCustomWindowControls()` en `src/lib/shell.ts`. Permisos sumados en `capabilities/default.json`: `core:window:allow-minimize`, `allow-toggle-maximize`, `allow-is-maximized`.
