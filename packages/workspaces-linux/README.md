# Workspaces (Linux)

Workspaces Next como app de escritorio de Linux, hecha con Electron. Chromium y no WebKitGTK (como el Tauri de
`packages/desktop`), así que va igual de rápido que en el navegador. La ventana muestra `http://localhost:5180`; el
backend (`lens-workspaces`, :4360) y la UI (`workspaces-next`, :5180) son los servicios systemd de usuario: si están
abajo al abrir, la app los arranca, y nunca los apaga.

- Sin marco nativo: Workspaces Next dibuja minimizar / maximizar / cerrar arriba a la derecha y usa el rail, el header
  del hilo y la parte de arriba del sidebar como barra de título (`src/components/shell/window-controls.tsx` y
  `src/styles/desktop.css` en workspaces-next). En el navegador no cambia nada.
- Cerrar la deja en la bandeja (las corridas siguen); "Salir" en la bandeja la cierra de verdad.
- `Ctrl+Alt+W` la trae al frente o la esconde. GNOME bajo Wayland no les da atajos globales a las apps, así que
  `install:desktop` lo crea como atajo de GNOME que corre la app con `--toggle`; con el `.deb` instalado:
  `bash scripts/bind-shortcut.sh`.
- Capturas: cada captura de la herramienta del sistema sale como tarjeta chica abajo a la izquierda, como en Captura
  (Copiar, Guardar, Editar, Cerrar al pasar el mouse; clic la abre en el editor; se va sola a los 12 s) (Impr Pant en GNOME, Spectacle en KDE
  —usa la carpeta configurada en sus opciones— y Win+Impr Pant o Recortes en Windows, que guardan en
  `Imágenes\Screenshots`, también si OneDrive la movió). El editor trae: flecha, línea, rectángulo,
  elipse, pluma, resaltador, texto, números de paso y tapar datos (mosaico), con colores, grosor y deshacer. `Ctrl C`
  copia, `Enter` copia y cierra, `Ctrl S` guarda el PNG en `~/Imágenes/Capturas`. En la bandeja: «Editar la última
  captura» y «Mostrar cada captura» para apagarlo.
- Los avisos del sistema vienen encendidos y al tocarlos traen la ventana, aunque esté en la bandeja.
- `F11` pantalla completa, `Ctrl +/-/0` zoom, `Ctrl+R`/`F5` recargar, `F12` devtools.
- Recuerda tamaño, posición y si estaba maximizada. Una sola instancia: abrirla de nuevo enfoca la que ya estaba.
- Los links que no son de Workspaces se abren en el navegador.

```sh
pnpm --filter @react-scan/workspaces-linux install   # baja Electron (sin compilar nada)
pnpm --filter @react-scan/workspaces-linux install:desktop   # lanzador en el menú de aplicaciones
pnpm --filter @react-scan/workspaces-linux start     # abrirla desde la terminal
```

## Paquetes

```sh
pnpm --filter @react-scan/workspaces-linux dist   # dist/workspaces-lens_<v>_amd64.deb y dist/workspaces-lens-<v>-x86_64.AppImage
sudo apt install ./dist/workspaces-lens_0.2.0_amd64.deb
```

En Windows (`pnpm --filter @react-scan/workspaces-linux dist:win`, desde Windows o con wine) sale un instalador
NSIS; ahí no hay systemd, así que el backend (:4360) y la UI (:5180) tienen que estar corriendo aparte.

El `.deb` se instala en `/opt/Workspaces` con el sandbox de Chromium configurado (no usa `--no-sandbox`). Solo
empaqueta la ventana: la UI sigue saliendo de `:5180`, así que los cambios de Workspaces Next se ven sin reinstalar;
hay que rearmarlo solo si cambia `src/`. Si estaba el lanzador de `install:desktop`, bórralo
(`~/.local/share/applications/workspaces-lens.desktop`) para que GNOME abra el instalado. El AppImage es portable y
corre con `--no-sandbox`.

Instalada desde el `.deb` o el AppImage, se actualiza sola: busca `latest-linux.yml` en
`https://sync.josbert.dev/downloads/` al abrir y cada 6 h, baja la versión nueva y la instala al salir. Para publicar
una, sube `version` en `package.json`, corre el `dist` y despliega la landing (`packages/lens-sync/DEPLOY.md`).

## Sandbox desde el repo

Ubuntu bloquea los user namespaces que usa el sandbox de Chromium, así que desde el repo la app corre con
`--no-sandbox` (solo carga localhost; los links externos van al navegador). `bash scripts/enable-sandbox.sh` instala
un perfil de AppArmor (pide la contraseña una vez: sudo en la terminal, la ventana de GNOME si no hay terminal) y rehace el lanzador sin esa opción.

- Si la página se cae, se recarga sola (hasta 3 veces por minuto); si se cuelga 20 s, también.
- `WORKSPACES_SHOT=/ruta.png` guarda una captura de la UI a los 5 s de cargar; `WORKSPACES_DEBUG_PORT=9333` abre el
  protocolo de DevTools en localhost para perfilarla.

## macOS

La misma app sale para Mac. Sin systemd, la app levanta el backend (:4360) y la UI (:5180) como procesos hijos con el
Node del repo (busca `node` en el PATH del shell de login, `~/.local/node`, Homebrew o `nodePath` en
`~/Library/Application Support/Workspaces/settings.json`) y al salir apaga solo los que arrancó. Logs en
`~/Library/Logs/Workspaces/`. El repo se busca en `WORKSPACES_REPO`, `repoDir` de ese mismo `settings.json` o
`~/react-scan-lens`; si no está, la app lo pregunta.

```sh
pnpm --filter @react-scan/workspaces-linux install:mac   # arma Workspaces.app y la copia a /Applications
pnpm --filter @react-scan/workspaces-linux dist:mac      # dist/workspaces-lens-<v>-mac-<arch>.dmg
```

- Menú de la app con Cmd+C/V/Z, Cmd+Q (sale de verdad) y Cmd+W (la deja en la barra de menús); clic en el Dock la trae.
- Capturas: las de Cmd+Shift+3/4/5 (Escritorio, o la carpeta de `com.apple.screencapture location`) salen como tarjeta.
- No está firmada, así que no se actualiza sola: se rearma con `install:mac`. Si la bajas de otro lado, la primera vez
  ábrela con clic derecho → Abrir.
