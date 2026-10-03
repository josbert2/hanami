# Lens Workspaces

Sesiones de Claude Code por proyecto, sin terminal. Es un servidor local en `:4360` que usa el
[Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk) y una interfaz web con el estilo de Coucou y la
estructura de T3 Code. La app de escritorio Lens lo levanta sola y lo abre desde el primer botón del dock.

```sh
pnpm --filter @react-scan/workspaces dev   # http://localhost:4360
```

## Qué hace

- **Workspaces:** una carpeta de proyecto con nombre, grupo, modelo, esfuerzo y nivel de acceso. Se guardan en
  `~/.config/react-scan-lens/workspaces.json`.
- **Sesiones:** son las de Claude Code (`~/.claude/projects`). Lo que empieces aquí se retoma con `claude --resume` y al revés.
  Carga tus `CLAUDE.md`, skills, hooks y MCP (`settingSources: user, project, local`).
- **Permisos:** cuando Claude quiere usar una herramienta que necesita permiso, aparece una tarjeta con
  Permitir, Permitir siempre (guarda la regla que sugiere Claude Code) o Rechazar.
- **Mochi:** el personaje de [Coucou](https://github.com/Louis-CFM/coucou) (MIT) muestra el estado de cada sesión en el
  sidebar, en la isla y en las tarjetas de permiso.
- **Agentation:** cada workspace aparece en "Enviar a" de react-scan (`claude-agent://<nombre>`, el mismo nombre que
  usa el hook `agentation-presence.mjs`). Si le mandas anotaciones mientras está quieto, `agentation.mjs` despierta su
  última sesión y el hook le entrega las anotaciones; si está trabajando, le llegan en el siguiente paso. Cada
  anotación despierta al workspace una sola vez. El sidebar muestra cuántas esperan y si el servidor (4747) responde.
- **Comandos:** escribir `/` en el compositor abre los comandos y skills (`~/.claude` y `.claude` del proyecto); `@`
  menciona apps MCP y archivos del proyecto.
- **Cola:** mientras Claude trabaja, Enter encola el mensaje; sale solo al terminar ("Enviar ya" detiene lo actual).
- **Notificaciones:** avisos en la app y del sistema (si no está al frente) al terminar, al pedir permiso o al preguntar,
  con acciones y el sonido de Mochi (`/sounds/*.wav`, de `~/.config/react-scan-lens/companion-sounds`). Se ajustan en Ajustes.
- **Panel de trabajo:** todos los pedidos de todos los workspaces (en curso, esperándote, terminados, con error). Lo
  terminado se guarda en `~/.config/react-scan-lens/run-log.json` (últimos 500).
- **Terminal y vista previa:** el botón "Terminal" abre a la derecha la app en un iframe (detecta sola la URL local que
  imprime el servidor) y las terminales del proyecto. Los procesos corren en su propio grupo y se detienen con el servidor.
- **Isla flotante:** `island.html` es la isla que la app de escritorio abre en una ventana transparente siempre encima
  (Tauri, ventana `island`); los clics atraviesan la ventana salvo sobre la isla.
- **Landing:** `landing.html`, con lista de espera local (`~/.config/react-scan-lens/waitlist.json`).
- **Ajustes:** tema, color, valores por defecto, notificaciones, workspaces y Agentation
  (`~/.config/react-scan-lens/workspaces-settings.json`).
- **Apariencia:** esquema Sistema/Claro/Oscuro, temas Grafito y Vidrio con acento, contraste, opacidad del vidrio,
  colores del diff (rojo y verde o azul y naranja), animaciones y su duración, barra lateral compacta, agrupar por
  categoría, fuentes y tamaño con vista previa, y ajuste de línea. Se guarda en `localStorage` (`lens-ws-appearance`).
  El tema claro se genera: `node scripts/light-theme.mjs` escribe `ui/theme-claro.css` a partir de `styles.css` y
  `theme-grafito.css`; los retoques a mano van en `ui/theme-claro.extra.css`. Hay que correrlo de nuevo al tocar el CSS.

## API

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/api/events` | SSE: `run`, `delta`, `items`, `result`, `permission`, `permission-resolved`, `agentation` |
| GET/POST | `/api/workspaces` | Listar / crear (`{path, name, group, model, access}`) |
| PATCH/DELETE | `/api/workspaces/:id` | Cambiar modelo, esfuerzo, acceso… / quitar |
| GET | `/api/workspaces/:id/sessions[/:sessionId]` | Sesiones del proyecto / historial de una |
| GET | `/api/workspaces/:id/commands` | Comandos y skills para el menú `/` |
| GET | `/api/workspaces/:id/mentions?q=` | Apps MCP y archivos para el menú `@` |
| GET/POST | `/api/workspaces/:id/terminals` | Terminales del workspace / abrir una (`{command}`) |
| POST/DELETE | `/api/terminals/:id/stop` · `/restart` · `/api/terminals/:id` | Detener, reiniciar, quitar |
| GET | `/api/runs?since=` | Pedidos en curso y terminados (panel) |
| GET/PATCH | `/api/settings` | Ajustes de la app |
| POST | `/api/waitlist` | `{email}` para la landing |
| POST | `/api/workspaces/:id/messages` | `{text, sessionId?, model?, effort?, access?}` arranca un pedido |
| POST | `/api/permissions/:id` | `{choice: "allow" \| "always" \| "deny"}` |
| POST | `/api/runs/:runId/stop` | Detiene un pedido |
| GET | `/api/browse?path=` · `/api/inspect?path=` | Explorar carpetas y detectar git y stack |

`ui/vendor/mochi-engine.js` es el motor de Mochi de Coucou empaquetado como `window.MochiEngine`
(se regenera con esbuild desde `coucou/windows/src/mochi/engine.ts`).
