# Lens · Nueva pestaña

Extensión de Chrome (MV3) que cambia la pestaña nueva por un tablero de Lens Workspaces: qué workspace está trabajando, cuál espera tu permiso, dónde quedaste y tus pestañas guardadas. Un clic abre Workspaces en ese workspace o esa sesión.

Es HTML, CSS y JS sin build ni dependencias. Mochi usa el mismo motor de la app (`mochi-engine.js`, copiado de `packages/workspaces/ui/vendor`).

## Qué necesita

- Workspaces corriendo en `http://localhost:4360`:
  ```
  cd ~/root/personal/react-scan-lens/packages/workspaces && node server.mjs
  ```
  Si no responde, la pestaña muestra "Workspaces está apagado" con ese comando y reintenta cada 15 s.

## Cómo cargarla (Chrome o Brave)

1. Abre `chrome://extensions` (en Brave, `brave://extensions`).
2. Activa el **Modo desarrollador**.
3. Pulsa **Cargar descomprimida** y elige esta carpeta (`packages/lens-newtab`).
4. Abre una pestaña nueva. Si el navegador pregunta si quieres mantener el cambio, elige mantenerlo.

Si editas los archivos, pulsa el botón de recargar de la extensión en `chrome://extensions`.

## Ajustes

El botón de la esquina inferior derecha abre los ajustes:

- **Diseño:** Bienvenida, Lo vivo primero o Escena de Mochis.
- **Tu nombre** en el saludo y **mostrar segundos** en la hora.
- **Color del reloj** (en la Escena de Mochis): Grafito, Lima, Cian, Atardecer, Aurora, Mono, Mochi (el color de tu workspace más activo) o Personalizado con dos colores, y **Brillo que pasa** para el destello que recorre la hora cada 6 s.
- **Secciones:** Seguir donde quedaste, Pestañas guardadas y Ahora mismo.

Se guardan en `chrome.storage.local` (con `localStorage` de respaldo).

## Atajos

- `/` o `Ctrl K`: enfoca el buscador. En la Escena de Mochis basta con empezar a escribir.
- Flechas y `Enter`: abren el resultado marcado (por defecto, el primero).

## Enlaces que usa

- `http://localhost:4360/?workspace=<id>&session=<id>` abre ese workspace y esa sesión.
- `http://localhost:4360/?new=workspace` abre el diálogo "Nuevo workspace".
