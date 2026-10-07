# Workspaces Next — auditoría de paridad con el legacy

Fecha: 2026-10-07. Auditoría de solo lectura: grep y lectura de código en los dos árboles y en los commits. No se corrió
ningún build. `pnpm compare` **no se corrió**: `uptime` daba un load de 6–7, por encima del límite de 3.

- Legacy: `packages/workspaces/ui/` (abreviado **L/**), servido en `:4360`.
- Next: `packages/workspaces-next/src/` (abreviado **N/**), en `:5180`.
- ✅ portada · 🟡 parcial · ❌ no está · N/A no aplica (no existe en el legacy o es otro paquete).

**Sobre los commits "de hoy":** los 23 commits del legacy en `packages/workspaces/ui` son del 2026-10-06 (08:40 a 23:40).
Next se escribió ese mismo día entre las 15:25 y las 22:53, y **casi todos ya están portados**: no leídas, arrastre de
categorías, timeline, pastillas de URL, mensaje fijado, Estados con plantillas y demo, documento de agentes con Mentor y
panel de sincronización. Lo que más falta es lo que **todavía no está commiteado** en el legacy: `neverPause`, la charla de
Mochis y el script de consola de Copiar.

Next usa los mismos CSS del legacy. Todo lo que en el legacy es solo CSS funciona igual cuando coinciden las clases, y
coinciden: la línea del timeline, el punto cian y los temas Vidrio y Claro del panel de sync.

## 1. Rail, perfiles y shell

| Función | Legacy | Next | Estado | Nota |
|---|---|---|---|---|
| Logo Mochi → `/mochi.html` | L/index.html:72 | N/components/shell/rail.tsx | ✅ | |
| 11 vistas del rail (Proyectos, Contexto, Agentes, Tablero, Panel, Oficina, Pestañas, Copiar, Notas, Transferir, Adjuntos) | L/index.html:75-117 | N/components/shell/rail-items.tsx, N/views.ts | ✅ | Mismos iconos, textos y orden |
| Ajustes + enlace "Mochi" | L/index.html:123-130 | N/components/shell/rail.tsx | ✅ | |
| Estado activo del rail | L/app.js:9642 `setView` | N/components/shell/rail.tsx | ✅ | Sale de la URL |
| Tooltips del rail con el nombre corto a la derecha | L/app.js:11165-11171 | N/components/tooltip/tooltip.tsx | 🟡 | Muestra el `title` largo ("Contexto del workspace"), sin `data-tip-side="right"` ni `aria-label` |
| Avatar de perfil (inicial, color, correo) | L/app.js:11242 | N/components/shell/rail.tsx | ✅ | |
| Menú de perfiles (plan, cantidad, Alt N, check) | L/app.js:11242-11258 | N/components/shell/profile-menu.tsx | ✅ | |
| Agregar / editar perfil | L/app.js:11427 | N/components/dialogs/profile-dialog.tsx | ✅ | |
| Workspaces por perfil (tablero) | L/app.js:11257, 11398 | N/components/settings/general/profile-board.tsx | ✅ | |
| Alt+1..9 cambia de perfil | L/app.js:11417 | N/components/shell/use-profile-shortcuts.ts | ✅ | |
| Cambiar perfil abre su primer workspace | L/app.js:11357 | N/components/shell/use-switch-profile.ts | 🟡 | Con un perfil sin workspaces, el legacy cierra el actual y Next lo deja abierto |
| Cerrar sesión | L/app.js:11258, 11390 | N/components/shell/profile-menu.tsx | ✅ | |
| Pantalla de login con Mochi | L/app.js:10946-11066 | N/components/login/login-gate.tsx | ✅ | |
| Volver al login si se cierra la sesión | L/app.js `onSyncEvent` | N/live/live-cache-bridge.tsx | ✅ | |
| "Mientras no estabas" | L/app.js:11495-11550 | N/components/shell/use-away-summary.ts | ✅ | |
| Título y favicon de la pestaña | L/app.js:11584-11695 | N/components/island/tab-favicon.tsx | ✅ | |
| Pausar animaciones con la pestaña oculta | L/app.js:8326 | N/hooks/use-tab-hidden-class.ts | ✅ | |
| Estado vacío (elige un workspace, otra carpeta) | L/index.html:154-200 | N/components/thread/empty-state.tsx | ✅ | |

## 2. Barra lateral

| Función | Legacy | Next | Estado | Nota |
|---|---|---|---|---|
| Botón dividido "Nuevo workspace" + Consulta | L/index.html:134-145, app.js:5404 | N/components/shell/sidebar.tsx | ✅ | |
| Diálogo de nuevo workspace (ruta, explorador, nombre, grupo, modelo/acceso, reglas) | L/app.js:5135 | N/components/dialogs/workspace-dialog.tsx, folder-browser.tsx | ✅ | |
| Grupos: Fijados, En curso, propios, En pausa/Terminados abajo | L/app.js:1371-1423 | N/components/sidebar/group-workspaces.ts, workspace-list.tsx | ✅ | |
| Sin agrupar ("Proyectos") según preferencia | L/app.js:1378 | N/components/sidebar/group-workspaces.ts | ✅ | |
| Categorías plegables y recordadas | L/app.js:1596-1610 | N/components/sidebar/group-header.tsx, N/stores/sidebar-prefs-store.ts | ✅ | Misma clave `lens-ws-collapsed-groups` |
| Pausa automática tras 1 h (`AUTO_PAUSE_MS`) | L/app.js:1588-1594 | N/components/sidebar/workspace-status.ts | ✅ | |
| **"Nunca en pausa"** en la regla (`workspace.neverPause`) | L/app.js:1592 (sin commitear) | — | ❌ | `categoryOf` no lo mira y el tipo `Workspace` no tiene el campo |
| **"Nunca en pausa"**: interruptor en los ajustes del workspace | L/app.js:~7332, ~7501 (sin commitear) | — | ❌ | Falta el bloque `wss-toggle` |
| Arrastrar categorías (bloque levantado, las demás se deslizan, asentado, scroll en bordes, Esc, Alt+↑/↓) | L/app.js:1616-1747 (658e853, 737897f) | N/components/sidebar/use-group-sort.ts | ✅ | |
| Arrastrar workspaces entre grupos | — | — | N/A | El legacy tampoco lo tiene; usa "Mover a…" |
| Menú contextual (Mover a, Nueva categoría, Fijar, Configurar, Quitar) | L/app.js:1749-1819 | N/components/sidebar/workspace-context-menu.tsx | ✅ | |
| Mochi por fila (estado, color, emote) y anillo | L/app.js:1396-1400 | N/components/sidebar/workspace-row.tsx | ✅ | |
| Insignia de la fila (corona, letra, favicon) | L/app.js:1401, 1443 | N/components/sidebar/workspace-row.tsx, N/hooks/use-favicon.ts | ✅ | |
| Fijar, engranaje, conteo de sesiones, plegar | L/app.js:1404-1409 | N/components/sidebar/workspace-row.tsx | ✅ | |
| Contador de anotaciones de Agentation por fila | L/app.js:1407 | — | ❌ | Falta `annotation-count` / `pendingAnnotations` |
| Pie de Agentation (conectado / sin conexión) | L/app.js:1436-1440 | N/components/shell/sidebar.tsx:104 | 🟡 | Fijo en `data-connected="false"`. `agentation-store` tiene el dato pero no está conectado al pie |
| Número de no leídas en el workspace / modo punto | L/app.js:1359, 1408 (0f4bd51, 4efbc27) | N/components/sidebar/workspace-list.tsx:25, workspace-row.tsx | 🟡 | Se dibuja, pero no se borra nunca (ver la fila de marcar como leída) |
| Punto cian de no leída por hilo | L/app.js:1542-1552 (d36fa03) | N/components/sidebar/session-row.tsx | 🟡 | No excluye la sesión abierta |
| **Marcar la sesión como leída al abrirla** | L/app.js:1351, 4166, 4195 | — | ❌ | Nada escribe `seenSessions` al abrir una sesión, así que las no leídas no se borran nunca |
| La no leída aparece sin recargar (refresco cada 20 s) | L/app.js:~7771 (13f5a78) | N/components/sidebar/use-activity-refresh.ts | ✅ | |
| Filtro "No leídas (N)" / "← Ver todas" | L/app.js:1572 | N/components/sidebar/session-sublist.tsx | ✅ | Depende de que se arregle marcar como leída |
| Ajuste "Respuestas nuevas" (sesiones / punto / no) | L/app.js:1365-1367, index.html:594 (c1c04b7) | N/components/settings/appearance/interface-group.tsx | ✅ | |
| Sublista de sesiones (timeline, actividad, rama, fijada, "Ver N más") | L/app.js:1494-1580 | N/components/sidebar/session-sublist.tsx, session-row.tsx | 🟡 | Falta la animación de entrada `is-entering` |
| La línea del timeline termina en la última sesión | L/styles.css (50ac7b5) | CSS compartido | ✅ | |
| Anteriores al workspace (N) | L/app.js:1569 | N/components/sidebar/session-sublist.tsx | ✅ | |
| Archivadas (N) | L/app.js:1566 | N/components/sidebar/session-sublist.tsx | ✅ | |
| Posponer: menú, Pospuestas (N), despertar | L/app.js:8342-8389, 5291 | N/components/sidebar/snooze-menu.tsx | ✅ | |
| Fijar, renombrar y borrar sesión | L/app.js:1516-1525 | N/components/sidebar/session-row.tsx, use-session-actions.ts | ✅ | |
| Ajustes del workspace (nombre, color, icono, Mochi, grupo, modelo/esfuerzo/acceso, Lens, credenciales, reglas, quitar) | L/app.js:7276-7520 | N/components/dialogs/workspace-settings-dialog.tsx | 🟡 | Todo menos "Nunca en pausa" |
| **Charla de Mochis** (burbujas cada 20–50 s, respuesta del vecino, emotes, `appearance.sidebarChat`) | L/app.js:462-554 (sin commitear) | — | ❌ | No existe en Next. El legacy no tiene un ajuste visible para esto; solo respeta `"off"` |
| Tip con el nombre en modo compacto | L/app.js:1398 | N/components/sidebar/workspace-row.tsx | ✅ | |
| Buscar workspaces en el sidebar | — | — | N/A | No existe en el legacy |

## 3. Sincronización

| Función | Legacy | Next | Estado | Nota |
|---|---|---|---|---|
| Punto del rail verde / ámbar / gris por repo | L/app.js:4232 (fa2e0bc) | N/components/sync-dot/sync-dot.tsx, utils/sync-repos.ts | ✅ | |
| Panel al pasar el mouse con los pendientes | L/app.js:4243-4340 (0aece1b) | N/components/sync-dot/sync-dot.tsx | ✅ | |
| Panel en lista: columnas, skeleton, Bajar / Commit… / Subir con confirmación, "N al día" | L/app.js:4255-4408 (6a7441d) | N/components/sync-dot/sync-panel-body.tsx, sync-row.tsx | ✅ | "Commit…" abre el panel de GitHub |
| Pulido: scroll, temas Vidrio y Claro, foco | L/styles.css (ed4350a) | CSS compartido + `onFocus`/`onBlur` | ✅ | |
| Revisión periódica del remoto (3 min) | L/app.js:8654-8660 | N/components/sync-dot/sync-dot-queries.ts | ✅ | |
| Aviso de commits nuevos en el remoto | L/app.js:8613 | N/components/sync-dot/use-remote-commits-notice.ts | ✅ | |
| Sync entre PCs con cuenta: estado, Sincronizar ahora, Verificar, intervalo, workspaces de otras PCs, tus PCs, contraseña, salir | L/app.js:10641-10790 (f4cf85a) | N/components/settings/sync-settings-card.tsx, sync-check-list.tsx | ✅ | Todos los endpoints `/sync/*` |
| Formulario de login de sync dentro de Ajustes | L/app.js:10663-10760 | N/components/login/login-gate.tsx | 🟡 | En Next es una pantalla completa (`root-layout.tsx:25`). Es un cambio de diseño, no una pérdida |
| "Llegaron cambios de otra PC" + escribir prefs | L/app.js `onSyncEvent` | N/live/use-sync-arrived-notice.ts | ✅ | |

## 4. Enlaces y atajos

| Función | Legacy | Next | Estado | Nota |
|---|---|---|---|---|
| **`?workspace=<id>&session=<id>`** | L/app.js:11097-11111 | — | ❌ | La ruta índice (N/router.tsx) solo lee `lens-ws-current`. La nueva pestaña de Lens (`packages/lens-newtab/newtab.js:52`, `background.js:13`) genera estos enlaces |
| **`?new=workspace`** (abre el diálogo de crear) | L/app.js:11109 | — | ❌ | Lo usa `lens-newtab` (`NEW_WS_URL`) |
| Restaurar la última vista (`lens-ws-view`) | L/app.js:9645, 11107 | N/router.tsx | 🟡 | Al recargar se conserva por la URL, pero entrar a `/` no vuelve a la última vista |
| Atrás / adelante del navegador | — | N/router.tsx | N/A | Next es mejor: el legacy no tiene historial |
| Mod+K paleta | L/app.js:8304 | N/components/palette/use-palette-shortcut.ts | ✅ | |
| Mod+S guardar / traer borrador | L/app.js:8312 | N/components/composer/use-stash-shortcut.ts | ✅ | |
| Mod+Shift+O nueva sesión | L/app.js:8315 | N/components/shell/use-new-session-shortcut.ts | ✅ | |
| Mod+J panel lateral | L/app.js:8319 | N/components/side-panel/use-side-panel-shortcuts.ts | ✅ | |
| Teclas de superficie (B, T, F, D, A, M, G, K, R, H, U, W, V) + Esc | L/app.js:6251 | N/components/side-panel/use-side-panel-shortcuts.ts | ✅ | |
| Editor de atajos + lista fija | L/app.js:10535-10600 | N/components/settings/keys/keys-editor.tsx | ✅ | |
| "/" busca en Ajustes | L/app.js:10529 | N/components/settings/settings-view.tsx:46 | ✅ | |
| Enter / Esc permitir o rechazar el permiso | L/app.js:11154-11162 | N/components/thread/permission-dock.tsx:19-31 | ✅ | "Permitir siempre" no tiene tecla, igual que en el legacy |
| **1 / 2 / 3 en el aviso de permiso** (Permitir, Rechazar, Abrir) | L/notify.js:66-91, app.js:4780-4790 | N/components/notify/notification-host.tsx:29, key-hint.tsx | ✅ | Escucha solo el aviso más viejo con `keys: true` |
| RePág, AvPág, Inicio, Fin, ↑ y ↓ en el hilo | L/app.js:3298 | N/components/thread/use-thread-follow.ts | ✅ | |
| Alt+A modo ausente | L/app.js:11868 | N/components/settings/general/afk/afk-layer.tsx:43 | ✅ | |
| Esc cierra menús | L/app.js:5401, 1817, 11415 | sidebar.tsx, rail.tsx, menú contextual | ✅ | |

## 5. Hilo

| Función | Legacy | Next | Estado | Nota |
|---|---|---|---|---|
| Turnos e items | L/app.js:2276 | N/components/thread/thread-item.tsx, thread-turns.tsx | ✅ | |
| Plegado "Trabajó X" | L/app.js:2835-2843 | N/components/thread/thread-turns.tsx:68-75 | ✅ | |
| Trazas de herramientas y agrupación | L/app.js:2385, 2605, 2744 | N/components/thread/trace.tsx, utils/group-traces.ts | ✅ | |
| Subagentes | L/app.js:2727-2742 | N/components/thread/utils/subagent-row.ts | ✅ | |
| Tarjetas de diff y hoja "Abrir diff" | L/app.js:2497, 2563 | N/components/thread/diff-card.tsx, diff-dialog.tsx | ✅ | |
| Barra de cambios | L/app.js:2466 | N/components/thread/changes-bar.tsx | ✅ | |
| Popover de diff al pasar el mouse | L/app.js:2768-2805 | — | N/A | Código muerto en el legacy: nada crea `data-diffchip` |
| Animación del streaming | L/app.js:1198-1299 | N/components/thread/stream/animate-streaming.ts | ✅ | |
| Opciones del streaming (movimientos, color, velocidad, blur, preset Kobra) | L/app.js:1140-1190 | N/components/settings/appearance/live-text-group.tsx | 🟡 | El `streamMotion` por defecto es "kobra" en Next y "shimmer" en el legacy |
| Seguir el final según intención + "ir al último" | L/app.js:3189-3300 | N/components/thread/use-thread-follow.ts | ✅ | |
| Cargar turnos anteriores (ventana de 120, `?all=1`) | L/app.js:2856-2895 | N/components/thread/thread-messages.tsx:99-130 | ✅ | |
| Minimapa | L/app.js:3328-3480 | N/components/thread/thread-minimap.tsx | ✅ | |
| Separador de pausa / "Última actividad hace…" | L/app.js:2811-2835, 2938 | N/components/thread/thread-messages.tsx:41 | ✅ | |
| Bloques de código con copiar | L/app.js:707-728 | N/components/thread/markdown/code-block-html.ts | ✅ | |
| Tablas con copiar | L/app.js:729-764 | N/components/thread/markdown/table-html.ts | ✅ | |
| Chips de archivo y links locales | L/app.js:568-586 | N/components/thread/markdown/file-chip-html.ts | ✅ | |
| Chips de fuentes (varias URLs) | L/app.js:640-705 | N/components/thread/markdown/chipify-sources.ts | ✅ | |
| Pastilla pastel para link suelto (local verde, sitio azul) | L/app.js:617-634 (ddf5177) | N/components/thread/markdown/chipify-sources.ts | ✅ | |
| Pastilla legible con el último segmento | L/app.js:529-536 (ee2849a) | N/components/thread/markdown/chipify-sources.ts:20-23 | ✅ | |
| Zoom de imágenes | L/app.js:8583 | N/components/thread/image-zoom.tsx | ✅ | |
| Rewind / "Volver y editar" | L/app.js:2122-2172 | N/components/thread/use-rewind.tsx | ✅ | |
| Copiar respuesta y hora del mensaje | L/app.js:2107, 2308 | N/components/thread/assistant-message.tsx | ✅ | |
| Citar selección | L/app.js:3484 | N/components/composer/cite-button.tsx | ✅ | |
| Mensajes largos plegables | L/app.js:2175-2190 | N/components/thread/user-message.tsx | ✅ | |
| Estado "pensando" | L/app.js:3659-3712 | N/components/thread/thinking-status.tsx | ✅ | |
| Lista de tareas (TodoWrite / TaskCreate) | L/app.js:2631-2718 | N/components/thread/task-rows.tsx | ✅ | |
| Pestañas de sesiones | L/app.js:4026-4130 | N/components/thread/session-tabs.tsx | ✅ | |
| Acciones del header (Lens, panel, aprender, nueva sesión, rama, GitHub) | L/app.js:3999, 6285 | N/components/thread/thread-header.tsx | ✅ | |
| **Chip de pedidos junto al título** (cantidad, tono, tip, clic al tablero) | L/app.js:3990-4024 | N/components/thread/thread-header.tsx:67 | ❌ | `#thread-pedidos` se renderiza con `hidden` y nada lo llena |
| Hero vacío con Mochi (golpes, mareo, burbuja `mochiSay`) | L/app.js:371-465, 3137 | N/components/thread/hero-empty.tsx, use-mochi-bubble.ts | ✅ | |
| Pedido entrante en el hilo (`board-in`) | L/app.js:2276 | N/components/thread/user-message.tsx | ✅ | |
| Mensaje fijado con anillo de progreso | L/pinned-ask.js, app.js:12072 (b197674) | N/components/island/pinned-ask.tsx | ✅ | |
| Ajuste "Mensaje fijado" (Siempre / Solo con tareas / No) | L/index.html:598, app.js:12073 | N/components/settings/appearance/interface-group.tsx:45 | 🟡 | Se aplica tarde: la pastilla no se repinta hasta el próximo scroll o cambio de hilo |
| Dock de permisos ("En «sesión» · abrir") | L/app.js:2951-2975 | N/components/thread/permission-dock.tsx | ✅ | |
| Vista rica de Bash | L/app.js:3022-3126 | N/components/thread/permission-card.tsx | ✅ | |
| Tarjeta de plan (ExitPlanMode) | L/app.js:2998 | N/components/thread/permission-card.tsx:34-49 | ✅ | |
| Preguntas (AskUserQuestion) con teclado y odómetro | L/question-card.js | N/components/thread/question-card.tsx, odometer.tsx | ✅ | |

## 6. Composer

| Función | Legacy | Next | Estado | Nota |
|---|---|---|---|---|
| Selectores de modelo, esfuerzo y acceso | L/app.js:40-74, 4507 | N/components/composer/picker-select.tsx | ✅ | |
| Adjuntos (subida con anillo, compresión) | L/app.js:111-240 | N/components/composer/add-files.ts, attachment-list.tsx | ✅ | |
| Arrastrar y soltar | L/app.js:5490-5560 | N/components/composer/composer-dropzone.tsx | ✅ | |
| Texto largo pegado como tarjeta | L/app.js:244, 5480 | N/components/composer/add-files.ts | ✅ | |
| Citas y referencias en el mensaje | L/app.js:141, 253-275 | N/components/composer/utils/compose-message-text.ts | ✅ | |
| Menú "@" y "/" | L/app.js:1836-2008 | N/components/composer/use-composer-menu.ts | ✅ | |
| Nota "Agentes para este pedido" | L/app.js:2249 | N/components/composer/utils/compose-message-text.ts | ✅ | |
| Historial de prompts ↑ y ↓ | L/app.js:7925-7955 | N/components/composer/use-prompt-history.ts | ✅ | |
| Cola de mensajes mientras trabaja | L/app.js:4521-4617 | N/components/composer/composer-queue.tsx | ✅ | |
| Stash / borradores (Ctrl+S) | L/app.js:7956-8058 | N/components/composer/stash-controls.tsx | ✅ | |
| Dictado | L/app.js:4477 | N/components/composer/dictate-button.tsx | ✅ | |
| Acciones rápidas | L/app.js:22 | N/components/composer/quick-actions.tsx | ✅ | |
| Medidor de contexto + compactar | L/app.js:5926-5935 | N/components/composer/context-meter.tsx | ✅ | |
| Chip de rama | L/app.js:4407, 8621 | N/components/composer/branch-chip.tsx | ✅ | |
| Enviar / parar, Enter y Shift+Enter | L/app.js:5455-5472 | N/components/composer/send-button.tsx | ✅ | |
| Desarchivar al enviar | L/app.js:6043 | N/components/composer/composer.tsx:97 | ✅ | |
| Avisos sobre el composer | L/app.js:5971-6042 | N/components/composer/composer-notices.tsx | ✅ | |

## 7. Isla, Mochi y avisos

| Función | Legacy | Next | Estado | Nota |
|---|---|---|---|---|
| Isla: estados, expansión, motion, celebración | L/app.js:3737-3848, island-motion.js | N/components/island/island.tsx, island-motion.ts | ✅ | |
| Isla: panel y preferencias (otros runs, lugar, tamaño) | L/app.js:3900-3925 | N/components/island/island-panel.tsx | ✅ | |
| Isla: música y agua | L/app.js:3752-3760 | N/components/island/island-extras-store.ts | ✅ | |
| Globo de la isla | L/app.js:3849-3895 | N/components/island/island-globe.tsx | ✅ | |
| Favicon con badge | L/app.js:11584-11695 | N/components/island/utils/draw-favicon-badge.ts | ✅ | |
| Ventana flotante de la isla (Tauri) | L/island.html | — | 🟡 | Sin port a React; sigue sirviéndose la página legacy |
| Página "Efectos de Mochi" | L/mochi.html | N/components/shell/rail.tsx:65 (enlace) | 🟡 | Enlaza a la página legacy |
| Motor de Mochi, color y emote por workspace | L/app.js:297-370, 1062-1115 | N/components/mochi/mochi.tsx | ✅ | |
| Mochi en la tarjeta de permiso | L/app.js:3014 | N/components/thread/permission-card.tsx:32 | ✅ | |
| Toasts | L/notify.js | N/components/notify/toast.tsx | ✅ | |
| Notificaciones de escritorio | L/app.js:4713 | N/components/notify/utils/desktop-notify.ts | ✅ | |
| Aviso de fin de run y de error | L/app.js:4725-4755 | N/components/notify/use-live-notifications.ts | ✅ | |
| Sonidos (estilos, volumen, eventos) | L/app.js:8419-8500 | N/components/notify/utils/play-cue.ts | ✅ | |
| **Sonido cuando llega un pedido** | L/app.js:4895 | — | ❌ | `soundPedido` existe, pero nadie llama `playCue("pedido")` en el evento `items` con `pedido-in` |
| Voz que lee la respuesta | L/app.js:4729, 8820 | N/components/notify/speak-text.ts | ✅ | |
| Aviso "¿Mandarlos al Mentor a entrenar?" | L/app.js:9234-9356 (168a3ec) | N/components/views/agents/mentor/mentor-training-host.tsx | ✅ | |
| Avisos de ejemplo | L/app.js:5948-5970 | N/components/settings/notifications/use-show-notice-examples.ts | ✅ | |

## 8. Ajustes

`settings-markup.tsx` no es HTML muerto. Lo genera `scripts/html-to-jsx.mjs` con las partes estáticas (menú, títulos,
Acerca de), y cada zona de controles se reemplaza por un componente React real según `settings-slots.json`.

| Función | Legacy | Next | Estado | Nota |
|---|---|---|---|---|
| Menú de 12 secciones + recordar la última | L/index.html:529, app.js:9736 | N/components/settings/settings-view.tsx | ✅ | |
| Buscador de ajustes | L/app.js:9740-9759 | N/components/settings/settings-view.tsx | ✅ | |
| Apariencia: esquema, temas, acento | L/index.html:533-556 | N/components/settings/appearance/scheme-group.tsx, themes-group.tsx, accent-group.tsx | ✅ | |
| Interfaz: contraste, vidrio, colores del diff | L/index.html:578-592 | N/components/settings/appearance/interface-group.tsx | ✅ | |
| Interfaz: pestañas de sesiones, línea de tiempo | L/index.html:~602-606 | N/components/settings/appearance/interface-group.tsx | ✅ | |
| Movimiento | L/index.html:612 | N/components/settings/appearance/motion-group.tsx | ✅ | |
| Barra lateral: estilo, compacta, agrupar | L/index.html:626 | N/components/settings/appearance/sidebar-group.tsx | ✅ | "Tarjetas" se guarda pero nadie lo lee, en ninguna de las dos |
| Tipografía | L/index.html:647 | N/components/settings/appearance/typography-group.tsx | ✅ | |
| Loader | L/index.html:693 | N/components/settings/appearance/loader-group.tsx | ✅ | |
| Texto en vivo | L/index.html:708 | N/components/settings/appearance/live-text-group.tsx | ✅ | |
| Estados: estudio con borrador, Aplicar / Descartar | L/app.js:9898, 10168 (7f2a7a1) | N/components/settings/states/states-group.tsx, studio-bar.tsx | ✅ | |
| Estados: paletas propias | L/app.js | N/components/settings/states/palette-panel.tsx | ✅ | |
| Estados: color por estado, contraste, unificar | L/app.js | N/components/settings/states/by-state-panel.tsx, contrast-note.tsx | ✅ | |
| Estados: loaders pro / píxel / dot-matrix por estado | L/app.js | N/components/settings/states/loaders-panel.tsx | ✅ | |
| Estados: Mochi por estado | L/app.js | N/components/settings/states/mochi-panel.tsx | ✅ | |
| Estados: plantillas (8 + propias, Activa / modificada) | L/app.js:9795 (4da8727) | N/components/settings/states/templates-panel.tsx | ✅ | |
| Estados: modal a pantalla completa con corrida simulada | L/index.html:1082, app.js:10317-10481 (16a8636) | N/components/settings/states/states-demo.tsx, demo-app.tsx | ✅ | |
| General: Base de datos | L/index.html:754 | N/components/settings/general/database-group.tsx | ✅ | |
| General: Notas del borde | L/index.html:761 | N/components/edgenotes/edgenotes-settings-card.tsx | ✅ | |
| General: Modo ausente (todas las opciones + vista previa) | L/index.html:786-850 | N/components/settings/general/afk/* | ✅ | |
| General: modelo, esfuerzo y acceso por defecto | L/index.html:854 | N/components/settings/general/new-workspaces-group.tsx | ✅ | |
| **General: archivar solas las sesiones sin uso / al mergear o cerrar el PR** | L/index.html:~870, app.js:4172 `autoArchiveIdle` | N/components/settings/general/new-workspaces-group.tsx | 🟡 | Los interruptores guardan, pero nada archiva: falta `autoArchiveIdle` y la llamada a `/github/done-branches` |
| General: tus workspaces | L/app.js:10875 | N/components/settings/general/settings-workspaces.tsx | ✅ | |
| General: workspaces por perfil | L/index.html:885 | N/components/settings/general/profile-board.tsx | ✅ | |
| Notificaciones: dónde, ejemplos, sistema, cuándo | L/index.html:891-926 | N/components/settings/notifications/notifications-group.tsx | ✅ | |
| Notificaciones: sugerir entrenamiento al terminar | L/index.html:~921 (168a3ec) | N/components/settings/notifications/notifications-group.tsx:80 | ✅ | |
| Sonidos | L/index.html:931 | N/components/settings/notifications/sounds-group.tsx | ✅ | |
| Mochi (dónde vive, tamaño, otros workspaces) | L/index.html:951-970 | N/components/settings/notifications/mochi-group.tsx | ✅ | |
| Integraciones: Agentation | L/index.html:976 | N/components/settings/integrations/agentation-group.tsx | ✅ | |
| Atajos | L/app.js:10542 | N/components/settings/keys/keys-editor.tsx | ✅ | |
| Novedades | L/app.js:8565 | N/components/settings/features/feature-log.tsx | ✅ | |
| Uso (30 días) | L/app.js:8524 | N/components/settings/usage/usage-card.tsx | ✅ | |
| Modelos | L/app.js:10831 | N/components/settings/models/models-list.tsx | ✅ | |
| Control de versiones | L/app.js:10838 | N/components/settings/git/git-list.tsx | ✅ | |
| Archivo (archivadas + desarchivar) | L/app.js:10843-10866 | N/components/settings/archive/archived-sessions.tsx | ✅ | |
| Acerca de | L/index.html:1023 | N/components/settings/settings-markup.tsx | ✅ | |

## 9. Agentes y Mentor

| Función | Legacy | Next | Estado | Nota |
|---|---|---|---|---|
| Modo Documento / Tarjetas | L/app.js:9219 | N/components/views/agents/agents-view.tsx | ✅ | |
| Pestañas Todos / Globales / Este workspace | L/app.js:8894 | N/components/views/agents/agents-view.tsx | ✅ | |
| Tarjetas de agente | L/app.js:8900-8930 | N/components/views/agents/agent-card.tsx | ✅ | |
| Nuevo agente / restaurar los de fábrica | L/app.js:8934, 8941 | N/components/views/agents/use-agent-library-actions.ts | ✅ | |
| Editor de agente de biblioteca | L/app.js:8959-9180 | N/components/views/agents/editor/agent-lib-editor.tsx | ✅ | |
| Perfil del agente del workspace (emociones, gemas, voz) | L/app.js:8740-8870 | N/components/dialogs/agent-profile-dialog.tsx | ✅ | |
| Documento: árbol + buscador + línea del Mentor | L/agent-doc.js:168-222 (54a4679) | N/components/views/agents/doc/doc-tree.tsx | ✅ | |
| Documento: propiedades y uso semanal | L/agent-doc.js:249 | N/components/views/agents/doc/doc-props.tsx | ✅ | |
| Documento: instrucciones por bloques, "/", guardado | L/agent-doc.js:275, 557-640 | N/components/views/agents/doc/doc-instructions.tsx | ✅ | |
| Sugerencias con control de cambios | L/agent-doc.js:224-248, 395 | N/components/views/agents/doc/track-changes.tsx | ✅ | |
| Memoria | L/agent-doc.js:299 | N/components/views/agents/doc/doc-memory.tsx | ✅ | |
| Skills | L/agent-doc.js:333 | N/components/views/agents/doc/doc-skills.tsx | ✅ | |
| Ejemplos | L/agent-doc.js:353 | N/components/views/agents/doc/doc-examples.tsx | ✅ | |
| Versiones (diff, restaurar) | L/agent-doc.js:368-393 | N/components/views/agents/doc/doc-history.tsx | ✅ | |
| Panel: Sugerencias / Comentarios / Mentor | L/agent-doc.js:496 | N/components/views/agents/doc/doc-side.tsx | ✅ | |
| Comentarios | L/agent-doc.js:124, 687 | N/components/views/agents/doc/use-comment-actions.ts | ✅ | |
| Página del Mentor | L/agent-doc.js:473 | N/components/views/agents/mentor/mentor-page.tsx | ✅ | |
| Ajustes del Mentor | L/agent-doc.js:428-471 | N/components/views/agents/mentor/mentor-settings.tsx | ✅ | |
| Informe del Mentor + polling | L/agent-doc.js:1054-1089 | N/components/views/agents/mentor/mentor-report.tsx | ✅ | |
| Evento SSE `mentor` | L/app.js `agentDoc.onMentor` | N/components/views/agents/mentor/mentor-training-host.tsx:177 | ✅ | |

## 10. Vistas

| Función | Legacy | Next | Estado | Nota |
|---|---|---|---|---|
| Tablero: columnas, hint, vacío | L/app.js:7573, 7678-7714 | N/components/views/board/board-view.tsx | ✅ | |
| Tablero: tarjeta (autor, número, nota, meta) | L/app.js:7614-7645 | N/components/views/board/board-card.tsx | ✅ | |
| Tablero: arrastrar entre columnas | L/app.js:7715-7733 | N/components/views/board/use-board-drag.ts | ✅ | |
| Tablero: pilas | L/app.js:7647-7712 | N/components/views/board/board-stack.tsx | ✅ | |
| Tablero: anotar pedido | L/app.js:7760 | N/components/views/board/board-compose.tsx | ✅ | |
| Tablero: entrega y cola | L/app.js:7602-7637 | N/components/views/board/utils/pedido-delivery.ts | ✅ | |
| Tablero: "Claude toma los pedidos" / "En cola" | L/index.html:496-498 | N/components/views/board/board-header.tsx | ✅ | |
| Tablero: ship, send, Ver corrida, Reabrir, borrar | L/app.js:7734, 7811-7845 | N/components/views/board/use-board-actions.ts | ✅ | |
| Notas: lista, pestañas, chips de color, por día | L/notes-view.js:18-145 | N/components/views/notes/notes-view.tsx | ✅ | |
| Notas: búsqueda y orden | L/notes-view.js:52, 370-400 | N/components/views/notes/notes-view.tsx | ✅ | |
| Notas: detalle y acciones | L/notes-view.js:147-305 | N/components/views/notes/note-detail.tsx | ✅ | |
| Notas: enviar a workspace o sesión | L/notes-view.js:214-276 | N/components/views/notes/send-picker.tsx | ✅ | |
| Pestañas: categorías, búsqueda, pegar URLs | L/tabs.js:13-200 | N/components/views/tabs/tabs-view.tsx | ✅ | |
| Pestañas: tarjeta | L/tabs.js:200-264 | N/components/views/tabs/tab-card.tsx | ✅ | |
| Pestañas: validar URL | L/tab-url.js | N/components/views/tabs/legacy-tab-url.d.ts | ✅ | Reusa el módulo legacy |
| Copiar: iframe de section-grab + Recargar | L/copy-view.js:7-75 (a0cbd72) | N/components/views/copy/copy-view.tsx | ✅ | |
| Copiar: portar a un workspace | L/copy-view.js:76-100 | N/components/views/copy/copy-view.tsx | ✅ | |
| **Copiar: "Script de consola"** (diálogo, pasos, código, Copiar, Descargar .js) | L/copy-view.js:11, 30-47, 104-145 (sin commitear) | — | ❌ | Next nunca llama `GET /api/grab/consola`. El endpoint del servidor también está sin commitear |
| Oficina: modo Mapa | L/office-map.js:235-640 | N/components/views/office/map/office-map-engine.ts | ✅ | |
| Oficina: modo Salas | L/office.js:7-450 | N/components/views/office/rooms/* | ✅ | |
| Oficina: temas, distribución, onboarding | L/office-map.js:43-165, office.js:457-535 | N/components/views/office/office-layout-card.tsx | ✅ | |
| Oficina: Decorar | L/office.js:535-605 | N/components/views/office/office-decor-panel.tsx | ✅ | |
| Oficina: "Lo que pasa" | L/office.js:390-404 | N/components/views/office/office-feed.tsx | ✅ | |
| Transferir: conectar PC, pares, expulsar | L/app.js:9443-9600 | N/components/views/transfer/transfer-cards.tsx | ✅ | |
| Transferir: enviar, progreso, abrir | L/app.js:9526-9640 | N/components/views/transfer/transfer-view.tsx | ✅ | |
| Transferir: red local + "Llegó un archivo" | L/app.js:9401, 9536 | N/components/views/transfer/transfer-lan-row.tsx | ✅ | |
| Adjuntos | L/attachments-view.js | N/components/views/attachments/attachments-view.tsx | ✅ | |
| Contexto: lienzo, pan, zoom, minimapa | L/knowledge.js:44-250 | N/components/views/knowledge/knowledge-canvas.tsx | ✅ | |
| Contexto: deshacer, bloquear, posiciones guardadas | L/knowledge.js:62-75, 461-505 | N/components/views/knowledge/knowledge-toolbar.tsx | ✅ | |
| Contexto: drawer y menú Agregar | L/knowledge.js:248-400 | N/components/views/knowledge/knowledge-drawer.tsx | ✅ | |
| Panel de trabajo | L/app.js:7146-7255 | N/components/views/panel/work-panel-view.tsx | ✅ | |
| Paleta Ctrl+K | L/app.js:8136-8325 | N/components/palette/command-palette.tsx | ✅ | |
| EdgeNotes | L/edgenotes.js | N/components/edgenotes/* | ✅ | |
| Modo ausente: plantillas, resumen, favicon dormido | L/app.js:11593-11990, afk-3d.js | N/components/settings/general/afk/afk-screen.tsx | ✅ | |
| Lens nueva pestaña (extensión) | packages/lens-newtab | — | N/A | Paquete aparte; depende de los enlaces de la sección 4 |

## 11. Panel lateral

| Función | Legacy | Next | Estado | Nota |
|---|---|---|---|---|
| Menú de superficies + pestañas persistidas | L/app.js:6119-6260 | N/components/side-panel/side-panel.tsx | ✅ | |
| Navegador | L/app.js:7006-7095 | N/components/side-panel/browser-preview.tsx | ✅ | |
| Terminal | L/app.js:6113-6118, 7096-7130 | N/components/side-panel/terminal-panel.tsx | ✅ | |
| Archivos | L/app.js:6806-6906 | N/components/side-panel/files-surface.tsx | ✅ | |
| Diff | L/app.js:6907-6944 | N/components/side-panel/diff-surface.tsx | ✅ | |
| GitHub | L/app.js:6262-6378 | N/components/side-panel/github-surface.tsx | ✅ | |
| Publicar (commit, push, PR, revisión) | L/app.js:6379-6575 | N/components/side-panel/publish-section.tsx | ✅ | |
| Guardar lo aprendido | L/app.js:6540-6570 | N/components/dialogs/memory-dialog.tsx | ✅ | |
| Mockups | L/app.js:6681-6805 | N/components/side-panel/mockups-surface.tsx | ✅ | |
| Referencias | L/app.js:6576-6680 | N/components/side-panel/references-surface.tsx | ✅ | |
| Historial | L/app.js:8683-8740 | N/components/side-panel/history-surface.tsx | ✅ | |
| Agentes corriendo | L/app.js:6945-6966 | N/components/side-panel/agents-surface.tsx | ✅ | |
| Dispositivo | L/app.js:6967-7005 | N/components/side-panel/device-surface.tsx | ✅ | |
| Ocio: música, video, agua | L/ocio/ocio.js | N/components/side-panel/ocio/* | ✅ | |
| Redimensionar el panel | L/app.js:11116-11152 | N/components/side-panel/dev-resizer.tsx | ✅ | |

## Conteo

Total: 252 filas. ✅ 223 · 🟡 14 · ❌ 10 · N/A 5 (las N/A no cuentan como faltantes).

## Lo que bloquea el cambio a :4360

Ordenado por uso diario. Los cuatro primeros, más el 6, afectan cosas que usas todos los días.

1. **Marcar sesiones como leídas.** Next nunca guarda una sesión como vista al abrirla, así que el número del workspace,
   el punto cian y "No leídas" crecen sin parar. Arreglarlo es escribir `seenSessions` al abrir, como en
   L/app.js:1351, 4166 y 4195, y excluir la sesión abierta.
2. **Enlaces `?workspace=&session=` y `?new=workspace`.** La nueva pestaña de Lens genera esos enlaces, y Next abre el
   último workspace guardado. Va en `N/router.tsx` (ruta índice) y luego hay que limpiar la URL.
3. **"Nunca en pausa"** (`neverPause`), en la regla de `workspace-status.ts` y en el interruptor de los ajustes del
   workspace. Está sin commitear en el legacy.
4. **Chip de pedidos en el header del hilo.** Hoy está siempre oculto.
5. **Sonido cuando llega un pedido.** Hay que llamar `playCue("pedido")` en el evento `items` con `pedido-in`.
6. **Archivado automático** de sesiones sin uso y de PR mergeado o cerrado: `autoArchiveIdle` + `/github/done-branches`.
7. **El ajuste "Mensaje fijado" se aplica tarde.** Hay que repintar la pastilla cuando cambia la preferencia.
8. **Agentation en el sidebar.** El pie queda fijo en "sin conexión" y falta el contador de anotaciones por fila.
9. **Charla de Mochis en el sidebar.** Es cosmética. Está sin commitear en el legacy; conviene commitearla allí antes de
   portarla.
10. **"Script de consola" en Copiar.** También sin commitear en el legacy, y el endpoint `/api/grab/consola` igual.

### Puede esperar

- Tooltips del rail: nombre corto, a la derecha y con `aria-label`.
- Entrar a `/` no vuelve a la última vista (`lens-ws-view`).
- Animación de entrada `is-entering` de la sublista de sesiones.
- Cambiar a un perfil sin workspaces deja abierto el anterior.
- `streamMotion` por defecto ("kobra" en Next, "shimmer" en el legacy).
- Ventana flotante de la isla (`island.html`) y página de efectos de Mochi (`mochi.html`). Siguen sirviéndose las
  legacy; al cambiar a `:4360` hay que asegurarse de que esas rutas se sigan sirviendo.
- Login de sync como pantalla completa en vez de dentro de Ajustes. Es una decisión de diseño, no un faltante.

### Antes del cambio, además

- Correr `pnpm compare` con la máquina tranquila (load < 3) para la comparación de capturas vista por vista, que esta
  auditoría no cubre.
- Commitear en el legacy los cambios pendientes (`neverPause`, charla de Mochis, script de consola, `grab.mjs` y
  `server.mjs`) para que la paridad se mida contra algo estable.
