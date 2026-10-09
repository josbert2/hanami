# Workspaces (Linux)

Workspaces Next como app de escritorio de Linux, hecha con Electron. Chromium y no WebKitGTK (como el Tauri de
`packages/desktop`), así que va igual de rápido que en el navegador. La ventana muestra `http://localhost:5180`; el
backend (`lens-workspaces`, :4360) y la UI (`workspaces-next`, :5180) son los servicios systemd de usuario: si están
abajo al abrir, la app los arranca, y nunca los apaga.

- Sin marco nativo: Workspaces Next dibuja minimizar / maximizar / cerrar arriba a la derecha y usa el rail, el header
  del hilo y la parte de arriba del sidebar como barra de título (`src/components/shell/window-controls.tsx` y
  `src/styles/desktop.css` en workspaces-next). En el navegador no cambia nada.
- Cerrar la deja en la bandeja (las corridas siguen); "Salir" en la bandeja la cierra de verdad.
- `Ctrl+Alt+W` la trae al frente o la esconde (bajo Wayland pasa por el portal de atajos de GNOME).
- `F11` pantalla completa, `Ctrl +/-/0` zoom, `Ctrl+R`/`F5` recargar, `F12` devtools.
- Recuerda tamaño, posición y si estaba maximizada. Una sola instancia: abrirla de nuevo enfoca la que ya estaba.
- Los links que no son de Workspaces se abren en el navegador.

```sh
pnpm --filter @react-scan/workspaces-linux install   # baja Electron (sin compilar nada)
pnpm --filter @react-scan/workspaces-linux install:desktop   # lanzador en el menú de aplicaciones
pnpm --filter @react-scan/workspaces-linux start     # abrirla desde la terminal
```

Corre con `--no-sandbox`: Ubuntu bloquea el sandbox SUID de Chromium para binarios fuera de `/opt`, y la ventana solo
carga localhost. `WORKSPACES_SHOT=/ruta.png` guarda una captura de la UI a los 5 s de cargar.
