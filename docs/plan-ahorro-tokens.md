# Plan: Workspaces gasta menos tokens (ideas de Codex)

Fecha: 2026-11-09. Sale de medir las últimas 40 sesiones de `~/.claude/projects` y de leer el repo de Codex CLI
(josbert2/codex, fork de openai/codex, commit e54a571, clonado en `/tmp/codex-t3`). Cada fase se puede cortar
ahí y deja todo andando.

Rutas: **C** = `codex-rs/` de Codex, **W** = `packages/workspaces/`, **SDK** =
`W/node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts` (versión 0.3.288).

## Diagnóstico

Medido sobre el `usage` de cada respuesta en los `.jsonl` de sesión (un turno = una llamada a la API):

| Medida | Valor |
|---|---|
| Piso por sesión (contexto del primer turno, antes de que escribas nada) | mediana ~58k, rango 28k–64k |
| Turnos por sesión larga | 900 – 3.000 |
| Pico de contexto | hasta 966k–975k (ventana de 1M) |
| Lectura de caché en una sesión larga | 430M – 1.230M tokens |
| Compactaciones en sesiones largas | 1–12, siempre tarde |

Conclusión: el gasto no es el piso, es que **cada turno relee todo el contexto** y el contexto crece hasta casi 1M
antes de compactar. Una sesión de 2.000 turnos con 300–900k de contexto multiplica eso por 2.000.

De dónde sale el piso de ~60k (`W/server.mjs` `startRun`, ~línea 1855):

- Preset `claude_code` + hasta 9 bloques de reglas en `systemPrompt.append` (perfil, reglas, pedidos, subagentes,
  credenciales, tareas, doop, checklist, navegador).
- MCP siempre adjuntos: pedidos, credenciales, tareas, doop, más los globales de `~/.claude.json` (agentation,
  mobbin, mobbin-clone, mobbin-pro, mtioon, mockups: cuatro de Mobbin casi duplicados).
- Subagentes del workspace como `agents`, ~66 skills listadas, `CLAUDE.md` global (3 KB) y `MEMORY.md` (8 KB).

## Fase 1 — Compactar antes y recortar salidas (lo que más ahorra)

Estado (2026-11-09): hechos 1, 3 y 4 en `W/server.mjs` y Ajustes → General → "Compactar la conversación"
(`workspaces-next/.../settings/general/new-workspaces-group.tsx`). Probado con el SDK: con
`CLAUDE_CODE_AUTO_COMPACT_WINDOW=60000` compactó de 75k a 2k. Por defecto 300k; `BASH_MAX_OUTPUT_LENGTH=15000`,
`MAX_MCP_OUTPUT_TOKENS=10000` (`contextEnv()`). La compactación sale en el hilo como nota, en vivo
(`normalizeMessage`) y en el historial (`readTranscriptTimes`, porque `getSessionMessages` no trae los `system`).
Hecho también 2: hook `PreCompact` que devuelve `COMPACT_INSTRUCTIONS` en `systemMessage` (probado: el SDK lo
pasa como instrucciones del resumen; la marca de prueba apareció en el `isCompactSummary`). 5: la carga diferida de
herramientas MCP ya viene activa por defecto en las corridas de Workspaces (las sesiones listan "deferred tools").

Objetivo: que ninguna sesión pase de ~250k de contexto y que una salida grande no se quede para siempre.
Listo cuando: una sesión larga de prueba compacta cerca del umbral y el pico medido baja de 966k a ≤300k.

1. **Umbral de compactación por workspace.** Codex lo fija con `model_auto_compact_token_limit`
   (`C/core/src/session/context_window.rs:61-74`). Aquí: `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` (o
   `CLAUDE_CODE_AUTO_COMPACT_WINDOW`, ambas en el bundle del SDK) en el `env` de `startRun`. Ajuste en
   Ajustes → Workspace, por defecto 25 %. Verificar primero que el SDK lo respeta.
2. **Compactar conservando tus pedidos.** Codex conserva literal los últimos mensajes del usuario hasta 20k tokens
   (`C/core/src/compact.rs:64,745`) y usa un prompt de traspaso (`C/prompts/templates/compact/prompt.md`). Aquí:
   hook `PreCompact` con `custom_instructions` ("conserva textual lo que pedí, decisiones y próximos pasos").
3. **Ver la compactación en el hilo.** Hoy no se trata `compact_boundary` (grep = 0). Pintar el mensaje
   `compact_boundary` (`SDK:3741`) y el `compact_summary` de `PostCompact` (`SDK:2563`) como un chip
   "Se compactó · 312k → 41k".
4. **Topes de salida, cabeza + cola.** Codex corta el medio y avisa con el total
   (`C/utils/output-truncation/src/lib.rs:25-50`, `C/utils/head-tail-buffer/src/lib.rs`,
   `C/core/src/mcp_tool_call.rs:1114`). Aquí: `BASH_MAX_OUTPUT_LENGTH` y `MAX_MCP_OUTPUT_TOKENS` en el `env`, y
   un `PostToolUse` con `updatedMCPToolOutput` (`SDK:2684`) que recorte las respuestas grandes de doop y tareas.
5. **Herramientas MCP diferidas.** Como `C/core/src/mcp_tool_exposure.rs:19-20`: `ENABLE_TOOL_SEARCH=auto` para
   que los esquemas MCP entren solo cuando se usan.

## Fase 2 — Bajar el piso y las imágenes

Notas del 2026-11-09:
- Imágenes: la API ya reduce a 1568 px de lado mayor y cobra ~1,6k tokens como máximo por imagen, así que achicar en
  el navegador ahorra subida, no tokens. Baja prioridad.
- Medido el piso: reglas añadidas ~5 KB (~1,5k tokens), 26 subagentes ~4 KB de descripciones, `MEMORY.md` 8 KB,
  descripciones de las 66 skills de `~/.claude/skills` ~22 KB.
- Corrección medida con el SDK (Haiku, "Responde solo OK"): sin config de usuario 15,1k; con toda la config de
  usuario (skills, CLAUDE.md, memoria, MCP globales) 18,6k; con todas las skills en `skillOverrides: off` 18,4k.
  Claude Code ya acota y difiere el listado de skills: filtrarlas ahorra ~200 tokens. Skills dinámicas descartado.
  Los MCP globales también van diferidos (tool search), así que sacar los Mobbin duplicados ahorra poco.

Objetivo: piso por sesión de ~60k a ≤35k; capturas más livianas.
Listo cuando: el primer turno de una sesión nueva mide ≤35k y una captura 4K entra a ≤1568 px.

1. **Reducir imágenes en el navegador.** Codex limita a 2048 px (`C/utils/image/src/lib.rs:26,163`). Hoy
   `W/ui/app.js:225-236` usa `readAsDataURL` sin redimensionar y `W/server.mjs:2131-2136` lo pasa tal cual.
   Canvas a 1568 px de lado mayor, WebP/JPEG 0,85.
2. **Reglas solo cuando aplican.** Mover a `append` condicional lo que hoy va siempre (checklist, credenciales,
   navegador) y acortar los textos. Medir el `append` y mostrarlo en la tarjeta de contexto.
3. **Presupuesto de instrucciones.** Codex avisa sobre 32 KiB (`C/config/src/config_toml.rs:77`,
   `C/core/src/agents_md_manager.rs:138-145`). Aviso en la UI cuando CLAUDE.md + memoria + append pasan de 32 KB.
4. **Memoria que poda.** Codex ordena por uso y poda lo viejo (`C/memories/README.md`, "Phase 2"). Hoy
   `W/memory.mjs` solo agrega bajo "## Aprendido en Workspaces": que proponga fusionar y borrar.
5. **MCP globales.** Dejar un solo Mobbin (`mobbin-pro`) en `~/.claude.json`; los otros, apagados por defecto
   con `managedSettings.deniedMcpServers` por workspace. Esto es config del usuario: pedir OK antes.

## Fase 3 — Sesiones cortas por diseño

Estado (2026-11-09): hechos 1 y 2. `POST /api/workspaces/:id/sessions/:sid/handoff` con `{ to: "claude" }` arma el
traspaso (`buildHandoff(..., target: "claude")`), abre una corrida nueva y espera su `sessionId` (hasta 20 s). En la
UI: menú de la pestaña → "Seguir en sesión nueva", y botón "Sesión nueva" en el aviso "Retomar con menos contexto"
que ya salía sobre 150k (`composer.tsx`, util `composer/utils/continue-in-new-session.ts`). Para 3 ya existe el modelo
"Automático" (`model-router.mjs`): basta elegirlo como modelo por defecto.

Objetivo: que lo natural sea abrir sesión nueva por tarea, sin perder el hilo.
Listo cuando: el botón existe y una sesión nueva arranca con el traspaso en ≤5k tokens.

1. **"Seguir en sesión nueva".** Codex tiene compactación por presupuesto sin resumen: ventana nueva, mismos hooks
   (`C/core/src/compact_token_budget.rs:16-60`). Aquí: `buildHandoff` (`W/handoff.mjs:18`) como primer mensaje de
   una sesión Claude nueva. Botón junto a "Compactar" (`W/ui/app.js:6113-6115`).
2. **Sugerirlo solo.** Cuando el contexto pase el 60 % del umbral, un aviso en el hilo con ese botón.
3. **Modelo y esfuerzo según pedido.** Hoy por defecto Opus + `high` (`W/server.mjs:364`). Usar
   `W/model-router.mjs` para que pedidos chicos vayan a Sonnet o esfuerzo medio.

## Fase 4 — Funciones nuevas sacadas de Codex

Estado (2026-11-09): hechos 1, 2, 3, 4 y 6. El 5 no se ofrece.
- Tope por pedido: ajuste `runBudgetUsd` (Ajustes → General, US$1–10, apagado por defecto) → `maxBudgetUsd`. Al
  llegar, el resultado `error_max_budget_usd` muestra «Se detuvo al llegar al tope…» y el error que lanza el SDK
  después se ignora (`liveRun.budgetReached`). Probado con US$0,001: corta en el primer turno.
- /goal: `W/goal.mjs`. `/goal <meta>` manda la meta con la consigna de comprobarla y cerrar con «META CUMPLIDA» o
  «META BLOQUEADA: motivo». Hook `Stop` (`goalStopHook`): si el último mensaje no trae la marca, `decision: "block"`
  con una continuación, hasta 4 vueltas. El tope por pedido sigue valiendo. Probado con Haiku: 1 vuelta y cerró
  probado.
- «Permitir siempre» de Bash guarda el prefijo (`commandPrefix`): `npm test`, `git status`, `npm run dev`, `ls`.
  Sin prefijo (se pregunta siempre): comandos con `; & | $ < > \` ( )`, intérpretes y shells, sudo, rm/mv/chmod,
  find, rutas y `VAR=…`. Para Bash ya no se guarda la regla sugerida por Claude en settings. El botón muestra
  «Siempre `npm test`».
- «Autónomo en sandbox»: `ACCESS_MODES.sandbox` = `acceptEdits` + `sandbox: { enabled, autoAllowBashIfSandboxed,
  allowUnsandboxedCommands, network.allowLocalBinding }` (bubblewrap). Probado: escribe en el proyecto sin
  preguntar, fuera da «solo lectura».
- Revisor automático: `permissionMode: 'auto'` en esta cuenta arranca como `default` (probado), así que no se ofrece.
- /fork: `POST /api/workspaces/:id/sessions/:sid/fork { messageId }` → `forkSession` hasta el mensaje anterior a ese
  pedido. Si hubo una compactación después, el SDK no corta: se borra la copia y responde 409 (usar "Seguir en sesión
  nueva"). UI: "Bifurcar desde acá" bajo cada pedido tuyo (`thread/user-message.tsx`,
  `thread/utils/fork-session-from.ts`); abre la sesión nueva con el pedido en el composer.
- /review: `W/review.mjs` (`startReview`/`readReview`), rutas `POST /review` y `GET /review/:id`. Solo lectura
  (Read, Grep, Glob y git sin `--output`/`--ext-diff`), `persistSession: false`, `outputFormat` json_schema. UI:
  "Revisar cambios" arriba del panel Cambios (`side-panel/review-box.tsx`), hallazgos P0–P3 con "Arreglar" que deja
  el hallazgo en el composer. Prueba real sobre este repo: 33 s, US$0,19, 3 hallazgos (dos válidos, ya corregidos).

Objetivo: lo que Codex hace bien y Workspaces no tiene. Cada punto es independiente.

1. **Bifurcar desde un mensaje (/fork).** `C/core/src/thread_rollout_truncation.rs:75`, `/fork` en
   `C/tui/src/slash_command.rs:37`. SDK: `forkSession(sessionId, { upToMessageId, title })` (`SDK:838`) o
   `resume` + `forkSession: true` + `resumeSessionAt` (`SDK:1709,2101`). En la UI: "Bifurcar desde aquí" en cada
   mensaje tuyo, con opción de restaurar el checkpoint de ese punto.
2. **/review.** Subagente de solo lectura (`C/core/src/tasks/review.rs:98-120`), tres objetivos: sin commit, contra
   la rama base, un commit (`C/prompts/src/review_request.rs:18-30`); rúbrica P0–P3 con confianza y `file:line`
   (`C/prompts/templates/review/rubric.md`). SDK: `query()` aparte con `persistSession: false`, Read/Grep/Glob y
   Bash limitado a `git diff`/`git log`, `outputFormat: { type: 'json_schema' }` (`SDK:1975`). Tarjetas de hallazgo
   con "Arreglar".
3. **Presupuesto por tarea (/goal).** `C/ext/goal/templates/goals/continuation.md`, `budget_limit.md`,
   `C/core/src/rollout_budget.rs`. SDK: `maxBudgetUsd` (`SDK:1932`, corta con `error_max_budget_usd`) y
   `maxTurns`; hook `Stop` con `additionalContext` (`SDK:9566-9570`) para seguir mientras no haya prueba de listo.
4. **"Permitir siempre" por prefijo de comando.** Hoy `allowAlways` guarda la herramienta
   (`W/server.mjs:1447-1450`): un "siempre" sobre Bash lo aprueba todo. Codex normaliza el comando
   (`C/core/src/command_canonicalization.rs:14`) y prohíbe prefijos amplios (`bash -c`, `node`, `git`, `npm run`;
   `C/core/src/exec_policy.rs:64`).
5. **Modo "Revisor automático".** El guardian de Codex (`C/core/src/guardian/mod.rs`,
   `C/prompts/templates/guardian/policy.md`). SDK: `permissionMode: 'auto'` (`SDK:2484`, `:1992`) como nuevo
   `ACCESS_MODES.auto` (`W/server.mjs:219-224`). Confirmar que la cuenta lo tiene.
6. **"Autónomo en sandbox".** `docs/sandbox.md` de Codex y
   `C/prompts/templates/permissions/sandbox_mode/workspace_write.md`. SDK: opción `sandbox` con
   `autoAllowBashIfSandboxed` / `allowUnsandboxedCommands` (`SDK:2194`, `:3472-3473`). Nivel entre "Acepta
   ediciones" y "Acceso completo".

## Descartado

- Ya existe en Workspaces: undo/ghost commits (`checkpoints.mjs`), plan tool (plan mode + TodoWrite), /btw,
  notificaciones, subagentes (`team.mjs`, `agents.mjs`), resume y lista de sesiones, resumen (`summarize.mjs`,
  `summary.mjs`), memoria básica (`memory.mjs`, `mentor.mjs`).
- Depende de OpenAI: compactación remota v2, realtime/voz, contexto por plan de ChatGPT
  (`C/core/src/session/token_budget.rs`).

## Cómo medir

Script de la medición (mismo para el antes y el después): recorre `~/.claude/projects/*/*.jsonl`, deduplica por
`message.id` y suma `input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens` y `output_tokens`.
Piso = contexto del primer turno; pico = máximo de los tres primeros sumados; compactaciones = mensajes
`system` con `subtype: "compact_boundary"`.

## Reglas al implementar

- Antes de reiniciar `:4360`, mirar `/api/runs`; reinicio diferido con `systemd-run --user --on-active=N`.
- Todo nuevo va detrás de un ajuste, apagado = el camino de hoy, hasta probarlo.
- Sin commit ni push sin pedido explícito.
