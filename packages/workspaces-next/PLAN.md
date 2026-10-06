# Workspaces Next — plan

UI nueva de Lens Workspaces en **Vite + React + TypeScript + TanStack Router/Query**, **idéntica** a la actual: misma
interfaz, mismas vistas, mismos estilos y animaciones. El legacy (`packages/workspaces/ui`, en `localhost:4360`)
**no se toca** y se sigue usando a diario hasta que la nueva lo cubra.

## Reglas

1. **Misma UI, pixel a pixel.** La nueva usa los mismos archivos CSS del legacy (`styles.css`, `theme-*.css`,
   `theme-palettes.css`, `edgenotes.css`, `agent-doc.css`) y genera desde React el mismo HTML con las mismas clases.
   No se rediseña nada. Cada vista se compara con captura contra el legacy antes de darla por hecha.
2. **Mismo servidor.** `packages/workspaces/server.mjs` sigue siendo el backend de las dos UIs. La nueva corre en
   `localhost:5180` y Vite hace proxy de `/api` (incluido `/api/events`) a `4360`. Mismos datos, mismo sync, misma cuenta.
3. **El servidor solo crece.** Nada que use el legacy cambia de forma; si la nueva necesita algo, es una ruta o campo nuevo.
4. **Sin regresiones del legacy.** Cada fase termina con el legacy funcionando igual.
5. **Paridad antes de cambiarse.** Se usa la nueva a diario recién cuando cubre lo que usas; el legacy queda de respaldo.

## Stack

| Pieza | Elección |
|---|---|
| Build / dev | Vite+ (`vp dev`, el toolchain del monorepo) + React 19 + TypeScript estricto |
| Rutas | TanStack Router (rutas tipadas: `/`, `/w/$workspaceId/s/$sessionId`, `/ajustes/$seccion`, `/notas`, …) |
| Datos del servidor | TanStack Query (lecturas y mutaciones de `/api/*`) |
| Tiempo real | Un solo `EventSource('/api/events')` que despacha a la caché de Query y a un store chico |
| Estado de UI | Zustand (vista, panel lateral, isla, composer); nada global suelto como en `app.js` |
| Estilos | Los CSS del legacy tal cual (mismos `<link>`, servidos por el proxy) + las mismas clases en JSX, y **Tailwind 4** sin preflight, con los tokens del legacy (`bg-ground`, `text-ink`, `text-dim`…) y escala en px (la raíz del legacy es 14px) para el layout y todo lo nuevo |
| Mochi | El mismo `mochi-engine.js` envuelto en un componente `<Mochi state mood color />` |
| Pruebas | Vitest (lógica) + Playwright: flujos y **comparación de capturas legacy vs nueva** por vista |

## Fases

### Fase 0 — Base (1–2 días) ✅
- Paquete `packages/workspaces-next`, Vite, TS, lint/format del monorepo, proxy a `4360`.
- CSS del legacy importado tal cual; script de comparación de capturas (misma vista en `4360` y `5180`).
- Cliente de API tipado (`api.ts`) y tipos de los eventos en vivo (`hello`, `run`, `delta`, `items`, `result`,
  `permission`, `sync`, `transfer`, … — 25 tipos).
- Capa de tiempo real: `useLiveEvents()` que reparte cada evento a Query/stores.
- Componente `<Mochi />` sobre el motor actual.

### Fase 1 — Entrar y moverse (3–4 días)
- Login con Mochi.
- Shell: rail, barra lateral de workspaces/sesiones, perfiles (cambiar, Alt 1–9, cerrar sesión).
- Ajustes: secciones con buscador; Base de datos + Sincronizar (check incluido).

### Fase 2 — Trabajar con Claude (5–7 días) ← la más delicada
- Hilo: turnos, herramientas, permisos y preguntas, streaming con la animación de texto, scroll por intención,
  carga de turnos anteriores, línea de tiempo.
- Composer: modelos/esfuerzo/acceso, adjuntos, pegado largo, citar, @agentes, borradores, historial.
- Isla y avisos (notificaciones, sonidos, favicon de Mochi).
- Meta: con esto la nueva ya sirve para el día a día.

### Fase 3 — Vistas (6–8 días)
Notas · Pestañas · Transferir · Adjuntos · Tablero de pedidos · Agentes + Mentor · Contexto · Copiar ·
Panel lateral (navegador, terminal, archivos, diff, GitHub, mockups, referencias, historial, ocio).

### Fase 4 — Oficina y extras (3–5 días)
Oficina en pixel art (canvas), modo ausente 3D, EdgeNotes, paleta Ctrl+K, atajos editables.

### Fase 5 — Cambio (1–2 días)
- Checklist de paridad vista por vista contra el legacy (capturas + flujos).
- La nueva pasa a servirse desde `4360` (el legacy queda en `/legacy` un tiempo).

**Total estimado: 4–5 semanas** de trabajo, usable a diario al cerrar la fase 2 (~2 semanas).

## Riesgos

- **Streaming y scroll del hilo:** el legacy está afinado cuadro a cuadro. Se porta con pruebas de Playwright que
  comparan el comportamiento, no a ojo.
- **Estado global de `app.js`:** se reparte en Query (datos del servidor) y stores chicos; es la mitad del trabajo.
- **Preferencias por origen:** la nueva en `5180` tiene su propio localStorage; se leen/escriben por `/api/prefs`
  (que ya sincroniza vía `prefs.json`), así las dos UIs ven el mismo tema, notas y ajustes.
- **Pruebas que ensucian datos reales:** los tests nunca escriben preferencias ni sesiones reales (rutas simuladas).
