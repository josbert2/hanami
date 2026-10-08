# Workspaces (Windows)

Workspaces Next como app de Windows, hecha con Tauri 2. La ventana muestra `http://localhost:5180`. El backend (4360) y la UI (5180) siguen corriendo en WSL: si no están levantados al abrir la app, ella los arranca, y al salir apaga solo los que arrancó.

- Cerrar la ventana la deja en la bandeja; "Salir" en la bandeja la cierra de verdad.
- `Ctrl+Alt+W` la trae al frente o la esconde.
- Los links que no son de Workspaces se abren en el navegador.
- Si se abre de nuevo, enfoca la ventana que ya estaba abierta.

```sh
bash scripts/build-windows.sh --run   # compila el .exe y lo abre
bash scripts/build-windows.sh         # instalador NSIS
```

Compila en `C:\Users\<usuario>\dev\workspaces-desktop` con el Rust y el Node de Windows. Los logs de los servidores quedan en WSL, en `/tmp/workspaces-desktop-*.log`.
