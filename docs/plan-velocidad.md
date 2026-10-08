# Plan: Workspaces más rápido y fluido

Fecha: 2026-10-08. Sale de medir Workspaces (server `:4360`, Next `:5180`) y de leer el repo de T3 Code
(pingdotgg/t3code, commit 12069ee). Cada fase se puede cortar ahí y deja todo andando.

## Ya hecho (2026-10-08, sin commitear)

- `:5180` sirve el build compilado (`pnpm dev` = `scripts/serve-app.mjs`), HMR en `:5181` con `pnpm dev:hmr`.
  Primera pantalla: de 3,8–6,4 s a 1,2 s.
- Prefs sin XHR síncrono, Google Fonts sin bloquear, scripts de Mochi con `defer`, sin blur inútil en Grafito.
- Server: run-log cacheado por mtime, `gitInfo` con caché de 4 s (`/api/workspaces` de 171 a 14 ms), archivos de
  `ui/` con ETag y 304.

## Fase 0 — Respaldo (5 min)

1. Commit de lo de hoy, separado de lo de la otra sesión (`neverPause`, script de consola, charla de Mochis).
2. Commit de lo pendiente del legacy que Next ya usa, para que la app de Windows no se rompa.

## Fase 1 — Sesiones calientes (lo que más se nota)

Hoy cada mensaje lanza un `claude` nuevo: 6–10 s antes de que empiece a pensar. T3 tiene un proceso vivo por hilo.

1. `query()` con el prompt como cola (AsyncIterable de `SDKUserMessage`), una por sesión. Los mensajes siguientes
   entran con `offer` al mismo proceso. Referencia: T3 `ClaudeAdapterV2.ts:614-717`.
2. Reusar el proceso solo si coinciden sesión, modelo y política (MCP, agentes, acceso). Si cambian, cerrar y
   reabrir con `resume`. Permisos con `setPermissionMode` en vivo.
3. Mensaje durante una corrida: `priority: "now"` sobre el mismo proceso, en vez de la cola actual que espera al
   final. Detener con `interrupt()`.
4. Cierre por inactividad (10 min, T3 usa 30) y tope de procesos vivos (3), por la RAM: cada uno pesa ~300 MB.
5. Detrás de un interruptor en Ajustes, apagado al principio. Apagado = el camino de hoy.
6. Checkpoint en paralelo con el arranque del SDK, no antes.

Riesgo: medio, es el corazón del server. Se prueba en un workspace de prueba antes de prenderlo.

## Fase 2 — Arranque más liviano (requiere tu OK: toca tu config global)

1. MCP por workspace: elegir cuáles carga cada uno (hoy carga Slack, Entrekids, Lottie, tres de Mobbin…). ~2 s.
2. Hook `agentation-presence`: que salga al instante con `LENS_WORKSPACES=1` también en `SessionStart` y
   `UserPromptSubmit`. ~1,5 s.
3. Limpiar `~/.claude/settings.json`: 145 KB, 864 reglas `Bash(...)` sueltas. Dejar reglas genéricas.

## Fase 3 — El hilo fluido mientras Claude escribe

1. Markdown incremental. Hoy `live-answer.tsx:36` rehace el HTML de toda la respuesta en cada frame: cuanto más
   larga, más lento. Parsear solo la cola desde el último bloque cerrado y reusar lo anterior
   (T3 `markdown-incremental.ts:33-80`).
2. Resaltado de código incremental con Shiki y caché al terminar (T3 `incrementalHighlighting.ts`).
3. React Compiler en `vite.config.ts` (T3 `vite.config.ts:184`): menos re-renders entre los 32 stores sin tocar
   componentes.
4. Virtualizar el hilo con `@legendapp/list` en vez de `TURN_WINDOW` (T3 `MessagesTimeline.tsx:1580-1625`): DOM
   chico, scroll anclado al fondo y posición recordada por hilo.
5. Fade de bloques nuevos con `@starting-style` y scroll suave al fondo.

## Fase 4 — Carga y peso

1. `autoCodeSplitting` de TanStack Router y `lazy()` para vistas pesadas (Fluent con three.js de 677 KB,
   feral-gradient de 360 KB ×2, oficina, Mochi showcase). El bundle principal pesa 1,4 MB.
2. Ir sacando el CSS legacy (565 KB) a medida que cada vista de Next tenga el suyo. Es la deuda grande; T3 carga
   ~80 KB.
3. Caché del hilo en el navegador: abrir una sesión muestra lo guardado al instante y pide solo lo nuevo.

## Fase 5 — Robustez (que nada se pierda)

1. Eventos con número de secuencia y `id:` en el SSE; al reconectar, `Last-Event-ID` y replay de lo que faltó.
2. Corridas en SQLite (o el MySQL que ya está) en vez de solo memoria; al reiniciar el server, retomar las que
   quedaron `running` con `resume` + "Continúa donde quedaste" (T3 `RestartContinuation.ts`).
3. `.catch` en `startRun` y `unhandledRejection` logueado, para que un error al cerrar una corrida no tumbe el server.
4. Seguridad del server: header propio (`X-Lens`) y validación de Host en todo `/api`; cerrar aprobación de permisos
   desde `/api/lens`.

## Más adelante

- Acceso desde el celular con `tailscale serve` y link de pareo de un uso (T3 `packages/tailscale`, `auth/`).
  Encaja con el plan de sync vía VPS.
- Búsqueda en el hilo con CSS Custom Highlight API, command palette, diff viewer con workers.

Los checkpoints ya están como en T3 (índice temporal y `refs/lens/checkpoints/*`), no hace falta tocarlos.
