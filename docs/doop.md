# Doop en Workspaces

Doop es el lienzo de diseño donde los agentes diseñan contigo en vivo, con HTML real. Está vendorizado en `packages/doop` (MIT, origen y parche en `packages/doop/LENS.md`) y corre en tu PC.

## Qué corre y dónde

| Pieza | Dirección | Servicio |
|---|---|---|
| Lienzo (web) | http://localhost:4300 | `lens-doop` |
| API y MCP | http://127.0.0.1:4400/mcp | `lens-doop` |
| App de escritorio | `packages/doop/desktop/src-tauri/target/release/bundle/` (AppImage o .deb) | — |

Si no carga: `systemctl --user status lens-doop` y `systemctl --user restart lens-doop`.

## Conectar (una sola vez)

Hay dos caminos y conviene tener los dos:

1. **Claude Code (tu cuenta).** En Doop: canvas → Connect AI → Claude Code. Corre `claude mcp add --transport http doop "http://localhost:4300/mcp"`, después `/mcp` → doop → Authenticate. Queda para todos los proyectos.
2. **Workspaces (agent key).** En Doop → Settings → Agent keys, crea una key (`dpk_…`) y pégala en Workspaces → Ajustes → Integraciones → Doop. Cada chat nuevo trae las herramientas de Doop y las reglas para usarlas. La pastilla de la vista Diseño pasa a «Agentes conectados».

## Cómo se usa

### Pedir un diseño

En cualquier chat de Workspaces escribe el pedido con «en Doop» o «en el lienzo»:

> diseña en Doop la landing de Wasin App, versión mobile

Se activa el agente **Diseñador en Doop**:

- Anota el pedido en el tablero de Pedidos.
- Busca el canvas con el nombre del workspace. Si no existe, lo crea.
- Diseña en frames nuevos y revisa cada uno con captura.
- Te devuelve el link del frame y deja el pedido en «revisar».

Mientras trabaja lo ves en vivo en el lienzo, con su estado al lado de «Claude».

### Pedir cambios desde Doop

1. En el lienzo, haz clic en un elemento y deja un comentario («más aire arriba», «este botón en verde»).
2. En Workspaces escribe «revisa los comentarios de Doop» (o «atiende el lienzo»).
3. Cada comentario abierto pasa a ser un pedido del tablero. El agente lo hace, te contesta en el hilo y lo resuelve. Si el gusto vale para el futuro, lo guarda en la memoria del canvas.

Los comentarios que mencionan a @doop, @ux, @copy, @brand, @a11y o @polish son de los agentes propios de Doop. El Diseñador en Doop no los toca.

### Ver el lienzo

- Barra de Workspaces → **Diseño** (el lápiz): abre http://localhost:4300 en su propia ventana.
- O la app de escritorio (AppImage).

## Doop o /mockup

- **`/mockup`** sigue igual: arma un HTML con tus reglas de diseño y lo deja en el historial de Mockups.
- **Doop** es para diseñar en vivo, iterar con comentarios y armar prototipos clickeables.
- Si el pedido dice «en Doop», va a Doop. Si dice «mockup», va a `/mockup`.

## Archivos

- Agente: `~/.config/react-scan-lens/agents.json` (id `disenador-en-doop`), editable en Workspaces → Agentes.
- Conexión de Workspaces: `packages/workspaces/doop.mjs` (key cifrada en `~/.config/react-scan-lens/doop.json`).
- Vista Diseño y Ajustes: `packages/workspaces-next/src/components/views/doop/`, `…/settings/integrations/doop-group.tsx`.
