# Lens · Nueva pestaña

Extensión de Chrome (MV3) que cambia la pestaña nueva por un tablero de Lens Workspaces: qué workspace está trabajando, cuál espera tu permiso, dónde quedaste y tus pestañas guardadas. Un clic abre Workspaces en ese workspace o esa sesión.

Es HTML, CSS y JS sin build ni dependencias. Mochi usa el mismo motor de la app con sus accesorios, sus extras y la mascota (`mochi-engine.js`, `mochi-outfits.js`, `mochi-extras.js` y `mochi-pet.js`, copiados de `packages/workspaces/ui`). Después de cambiarlos allá, corre `scripts/sync-mochi.sh`.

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
- **Fondo:** Ninguno, o uno de los fondos animados del modo ausente de la app (Líquido, Blur, Malla, Aurora boreal, Ondas, Bokeh) con su paleta. Se dibuja en WebGL a media resolución, se pausa con la pestaña oculta y queda quieto con movimiento reducido. También **Glyph Ember**: fuego ASCII (y aurora, sonar, matrix, plasma u olas, según el estilo) con sus estilos y **Quieto** para un cuadro fijo sin movimiento. Vive en `glyph-ember.js`, copiado de `~/root/personal/glyph-ember`.
- **Avisarme cuando…** una sesión pide permiso o pregunta, o termina (notificaciones del navegador), y **Sonidos** (solo con la pestaña a la vista).
- **Accesorios:** cada Mochi lleva los que elegiste para su workspace en la app. **Bailar al terminar:** al terminar una corrida su Mochi baila unos segundos en vez de dar la vuelta (nada se mueve con movimiento reducido).
- **Secciones:** Seguir donde quedaste, Pestañas guardadas, Ahora mismo y Mochi mascota (su ánimo sube con las corridas de hoy y baja con errores y paradas; acarícialo, dale una galletita o mándalo a dormir).

Se guardan en `chrome.storage.local` (con `localStorage` de respaldo).

## En vivo

- **Permisos ahí mismo:** cuando una sesión espera tu permiso aparece su tarjeta arriba a la derecha, con la herramienta y lo que quiere hacer. `1` Permitir, `2` Rechazar, `3` Abrir. Si es una pregunta, el número elige la opción.
- **Notificaciones:** un service worker mira `/api/runs` cada 30 s y avisa cuando algo pide permiso, pregunta o termina. Al hacer clic abre esa sesión. No repite avisos.
- **Mochi que despierta:** cuando un workspace termina, su Mochi se despierta un rato y suena el aviso de "terminado".
- **Punto de sincronización** (abajo a la derecha): verde si todos los repos están al día, ámbar si alguno tiene cambios sin commit o commits por bajar o subir. Al pasar el mouse muestra el detalle; clic en un repo abre su workspace.

## Contraseñas

La extensión llena tus logins guardados en Workspaces (Ajustes → Contraseñas) en cualquier sitio, como Bitwarden.

- **Vincularla, una vez:** en Workspaces, Ajustes → Contraseñas → Vincular extensión muestra un código de 6 dígitos (vale 2 minutos). Toca la llave que aparece en cualquier campo de login y escríbelo. La extensión recibe un token que guarda en `chrome.storage.local`; Workspaces solo guarda su hash.
- **Llenar:** la llave del campo lista las cuentas de ese sitio (mismo host, con o sin `www.`; nunca otro dominio) y llena usuario y contraseña con un clic. `Alt+Shift+L` llena sin mouse si hay una sola. Los logins de producción de un proyecto piden un segundo toque.
- **Guardar:** al enviar un login con una cuenta que no está, ofrece guardarla (o actualizar la contraseña si cambió): en la página siguiente o, si el sitio no cambia de página, ahí mismo. También se guarda a mano: con usuario y contraseña escritos, la llave muestra «Guardar en Workspaces».
- **PIN:** si pusiste uno en Ajustes, la bóveda se bloquea a los 15 minutos sin uso y la llave pide el PIN.

**Playground:** `node packages/lens-newtab/playground/server.mjs` levanta en `http://localhost:4341` un sitio de mentira con seis logins (clásico, sin cambiar de página, estado tipo React, en dos pasos, crear cuenta y el mismo login en otro host) y las cuentas que acepta.

`vault.js` corre en cada web y nunca recibe la lista de contraseñas: le pide a `vault-bg.js` la que eligió, y el sitio de cada pedido sale de la pestaña, no del mensaje.

## Atajos

- `/` o `Ctrl K`: enfoca el buscador. En la Escena de Mochis basta con empezar a escribir.
- Flechas y `Enter`: abren el resultado marcado (por defecto, el primero).
- **Pedidos:** escribe `workspace: lo que quieres` (o marca un workspace y pulsa `Tab`). `Enter` ofrece **Al tablero** (lo anota como pedido) o **Mandar a Claude** (arranca la corrida, o entra en cola si ya está trabajando). Antes de mandar pide confirmación.

## Enlaces que usa

- `http://localhost:4360/?workspace=<id>&session=<id>` abre ese workspace y esa sesión.
- `http://localhost:4360/?new=workspace` abre el diálogo "Nuevo workspace".

## Endpoints

- `GET /api/workspaces`, `/api/runs`, `/api/tabs`, `/api/workspaces/:id/sessions`: lo que se muestra.
- `GET /api/events` (stream): los permisos pendientes y los cambios de corrida. `POST /api/permissions/:id` con `{ choice: "allow" | "always" | "deny" | "answer", answers }` los responde.
- `POST /api/workspaces/:id/pedidos` crea un pedido; `POST /api/workspaces/:id/pedidos/:pedido/send` se lo manda a Claude.
- `GET /api/workspaces/:id/remote`: commits por bajar y por subir.

## Levantar Workspaces desde la pestaña

Si Workspaces está apagado, la pestaña muestra **Levantar Workspaces**. Para que ese botón funcione, instala una vez el ayudante en tu PC:

```bash
packages/lens-newtab/native/install.sh   # o, desde el .zip: ./native/install.sh
```

Registra un programa chico (`native/lens_host.py`) que Chrome, Brave, Chromium o Edge pueden llamar solo desde esta extensión. Únicamente sabe arrancar o reiniciar Workspaces: usa el servicio `lens-workspaces` si existe y, si no, corre `node server.mjs` en la carpeta de Workspaces (cámbiala con la variable `LENS_WORKSPACES_DIR`). Después de instalarlo, recarga la extensión.
