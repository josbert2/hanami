# react-scan-lens + Agentation + Claude

Guía de todo lo que se agregó sobre el fork de React Scan para trabajar "apuntando" a la interfaz: anotas un elemento, mejoras el pedido, pides mockups y se lo mandas a una sesión de Claude Code.

## Cómo levantar todo

Requisitos: Node 24 (el repo pide `>=22`; el Node 20 de la shell por defecto no sirve), pnpm 10 y Claude Code con sesión iniciada.

```sh
cd ~/root/personal/react-scan-lens
nvm use 24
pnpm install            # solo la primera vez

# Terminal 1: compila packages/scan en modo watch (el overlay de react-scan)
pnpm --filter react-scan dev

# Terminal 2: playground con el lens, Agentation y los endpoints de Claude
pnpm --filter @react-scan/lens dev    # http://localhost:4330
```

El servidor de Agentation (puerto 4747) lo levanta solo el MCP `agentation` al abrir Claude Code. Si no hay ninguna sesión abierta, levántalo a mano:

```sh
npx agentation-mcp server
```

Opcional, para que Jev revise los requerimientos:

```sh
grep ^TYPESAFE_API_KEY= ~/root/personal/jev-trader/.env > packages/lens/.env
```

Después de cambiar algo en `packages/scan`, recarga el navegador con Ctrl+Shift+R. Si el cambio no aparece, mira la sección de problemas conocidos.

## Qué hay

### 1. Mejorar requerimiento

En el detalle de una anotación (toolbar → Anotar → Historial → clic en una anotación) está el panel **Mejorar requerimiento**.

- 5 modos: **Pulir**, **Detallar**, **Técnico**, **Criterios** y **Preguntar**. El último elegido queda guardado.
- **Claude** reescribe el pedido con `claude -p` (Opus 5, `claude-opus-5`, con tu suscripción y sin API key; se cambia en `CLAUDE_MODEL` de `requirement-assistant.ts`) a partir del detalle completo de la anotación.
- **Jev** (TypeSafe) clasifica el tipo de cambio, puntúa la claridad de 0 a 4 y avisa qué falta. Solo corre si está `TYPESAFE_API_KEY` en `packages/lens/.env`.
- **Usar esta versión** reemplaza el comentario en Agentation y guarda el original en el atributo `comentarioOriginal`. En Preguntar, el botón agrega las preguntas en vez de reemplazar.

Endpoint: `POST /__react-scan/requerimiento` → `packages/lens/requirement-assistant.ts`.

### 2. Vista previa de lo que recibe el agente

Botón **Vista previa** en el popup de Agentation (junto a los chips de nivel) y en el detalle de la anotación. Abre un modal con los 5 niveles de salida:

| Nivel | Qué incluye |
|---|---|
| Compacto | Una línea: elemento, fuente y pedido |
| Estándar | Ruta, fuente, componentes de React y pedido |
| Detallado | Lo anterior, más clases, posición y texto cercano |
| Forense | Entorno, ruta DOM completa, estilos computados, accesibilidad y elementos cercanos |
| Mega | Forense, más el contexto de react-scan (props, CSS aplicado, HTML) y los cambios hechos en el editor |

El formato replica la salida de Agentation (`## Page Feedback: …`). **Copiar** y el botón Copiar del detalle usan este mismo formato.

### 3. Sesiones de Claude en "Enviar a"

Cada sesión de Claude Code se registra sola en Agentation como `claude-agent://<nombre>` gracias a tres hooks globales (`SessionStart`, `UserPromptSubmit`, `Stop`) en `~/.claude/settings.json`, que ejecutan `tools/claude/agentation-presence.mjs`.

- **abierta**: la sesión dio señales de vida en las últimas 12 h. **escuchando**: en los últimos 90 s.
- **Llegan solas.** Cuando la sesión termina un turno y queda libre, un hook `asyncRewake` (`agentation-presence.mjs escuchar`, en `SessionStart` y `Stop`) queda escuchando en segundo plano. Revisa Agentation cada 3 s y renueva la marca de vida cada 30 s, por eso la sesión figura "escuchando". Cuando llega algo para la sesión, lo toma y la **despierta** con las anotaciones, sin que le escribas.
- Si le escribes tú, el escucha se apaga (el archivo `~/.cache/agentation/escuchas/<sesión>.json` pasa a `ocupada`) y lo que haya pendiente entra con tu mensaje, como antes. Hay un solo escucha por sesión, y se apaga solo a las 8 h sin actividad.
- **Enviar** vs **A la cola**: "Enviar" (`modoEnvio: ahora`) entra aunque la sesión esté trabajando: el hook `PostToolUse` se lo pasa en su próximo paso. "A la cola" (`modoEnvio: cola`) espera a que la sesión termine y entra de a una, la más antigua primero, cuando el escucha la despierta.
- **Conversación por anotación:** en el detalle hay un hilo con Claude. Si respondes, la anotación vuelve a la sesión que la trabajó (se reabre si estaba resuelta) y le llega con todo el hilo. Claude contesta con `agentation-presence.mjs responder <id> "mensaje"`, y el resumen de `resolver` también queda como mensaje.
- El **panel de trabajo** se abre con un clic en la barrita "trabajando · …" y muestra tarjetas en tres columnas: Trabajando, En cola (numeradas) y Hechas.
- Cada anotación se marca `tomadoPor` y se verifica después de marcarla: si dos sesiones escuchan "Cualquier sesión", solo una se la queda.
- La sesión las cierra con `node ~/.local/bin/agentation-presence.mjs resolver <id> --resumen "…"`. El resumen aparece en react-scan.
- Si el servidor 4747 está caído, el hook no hace nada.

**Nombre de la sesión**, en este orden:

1. `/nombre-sesion Wasin` escrito dentro de la sesión.
2. La variable `AGENTATION_AGENT_NAME` al lanzar `claude`.
3. `~/.config/agentation/nombres.json`, que asocia carpetas con nombres (ejemplo en `tools/claude/nombres.ejemplo.json`):
   ```json
   { "~/root/bookforce/relay": "Wasin" }
   ```
4. El nombre de la carpeta donde se abrió la sesión.

El nombre se fija la primera vez que se ve la sesión (`~/.cache/agentation/sesiones.json`) y no cambia si después la sesión trabaja en otra carpeta.

"Cualquier sesión" la toma la primera sesión a la que le escribas, sea del proyecto que sea.

### 4. Mockups

Hay dos formas de pedirlos, y los dos terminan en el mismo historial.

**A. Como anotación (la forma normal)**

1. En el popup de Agentation, al lado de los niveles, activa el chip **Mockup ✦**. Aparecen los modos (Rediseño, 3 variantes, Estados, Tamaños); elige uno.
2. Escribe el pedido y aprieta **Agregar** como siempre. react-scan marca la anotación como mockup (`tipo: mockup`) y le suma los tokens de la página, el HTML del componente y el contexto Mega. En el historial se ve el badge **Mockup**.
3. Envíala a una sesión desde **Enviar a**, como cualquier anotación. La sesión la recibe y la resuelve con el comando **`/mockup`** (`tools/claude/mockup.md`, enlazado en `~/.claude/commands/`). Ese comando tiene el proceso completo: tu prompt de diseño, las skills, Mobbin, cómo entregar y el registro en el historial.
4. Al terminar, la sesión corre `resolver <id> --mockup`: la anotación queda resuelta con el link y el mockup entra al historial.

La marca se asocia a la anotación cuyo texto coincide con lo que escribiste en ese popup. Si activas Mockup y cancelas, no se marca ninguna otra.

`/mockup` también sirve suelto, escrito en cualquier sesión: `/mockup una tabla de facturas con filtros`. Lo guarda como `manual-<fecha>` y lo registra con `registrar`.

**B. Pedir mockup desde el editor visual**

En el editor visual (hover editor) hay un botón con ícono de imágenes: **Pedir mockup a Claude**.

1. Eliges qué quieres (**Rediseño**, **3 variantes**, **Estados** o **Tamaños**), una referencia de Mobbin opcional y el pedido.
2. En **Enviar a**:
   - **Generar aquí (claude -p)**, la opción por defecto: el dev server corre `claude -p` con el modelo de la línea `modelo:` de tu `mockup-prompt.md` (por defecto `claude-opus-5`, Opus 5). Puede leer la captura y buscar en tu Mobbin local (`mobbin-clone`). Con Opus tarda unos minutos (el máximo es 10).
   - **Una sesión**: el pedido le llega como anotación, con el HTML y la captura guardados en archivos, y ella lo publica como Artifact.
3. En la anotación aparece **Abrir mockup**. Escribe qué variante quieres y aprieta **Pasar al código**: le llega a la sesión elegida en "Enviar a" como pedido de implementación.

**Tu estilo en los mockups**: todo mockup sigue tu prompt de diseño, en `~/.config/agentation/mockup-prompt.md` (ejemplo en `tools/claude/mockup-prompt.ejemplo.md`). Se lee en cada pedido, así que lo editas sin reiniciar nada.

- Son tus reglas: tokens semánticos, tarjetas blancas, nada de fondos pastel, vacíos con la forma de su pantalla, botones de 36 px, español neutro. Mandan sobre cualquier gusto genérico.
- La línea `modelo: claude-opus-5` elige el modelo de `claude -p`. Usa el ID exacto: el alias `opus` puede resolver a una versión más nueva.
- La línea `skills:` elige las skills que se suman al prompt, desde `~/.claude/skills/<nombre>/SKILL.md`: `skills: frontend-design, baseline-ui`. `huashu-design` pesa 57 KB, así que mejor no incluirla entera.
- react-scan manda además los **tokens de la página** (las variables CSS de `:root`, sin la paleta por defecto de Tailwind) y las fuentes. El mockup usa esas mismas variables (`var(--primary)`, `var(--border)`…).
- Si el pedido va a una sesión en vez de a `claude -p`, la sesión recibe los tokens y la indicación de leer ese mismo archivo.

**Historial de mockups**: http://localhost:4330/__react-scan/mockups (también se abre con el link "Historial" del modal y de la anotación). Muestra cada mockup con su miniatura, el pedido, el modo, la fecha, el estado y quién lo generó, y links al mockup, al componente original y a la página. Arriba hay filtros por sesión (claude -p, Wasin…) con la cantidad de mockups de cada una. El filtro queda en la URL (`?sesion=Wasin`), así se puede guardar.

Archivos de cada mockup: `~/.cache/agentation/mockups/<id>/` (`mockup.html`, `componente.html`, `captura.*`, `meta.json`).

Endpoints: `POST /__react-scan/mockup` (arranca la generación) y `GET /__react-scan/mockups[/<id>[/original]]` → `packages/lens/mockup-generator.ts`.

### 5. Grabar, capturar y editar

- **Grabar** (botón con círculo en la toolbar): graba la pestaña y registra clics, campos y navegación, sin guardar valores. Mientras graba, la toolbar se achica. Al parar, el servidor (`packages/lens/screen-recorder.ts`) guarda el webm y 12 fotogramas en `~/.cache/agentation/grabaciones/<id>/`. Se envía a Claude como anotación `tipo: grabacion`.
- **Editor de video** (botón "Editar video"): recorte, velocidad, zoom automático en cada clic (se apaga clic por clic), fondo, marco, esquinas, sombra y subtítulos con fuente, tamaño, colores, opacidad del fondo y posición, o "Desde los pasos". Exporta MP4 o GIF con ffmpeg (`POST /__react-scan/grabacion-exportar`): zoom con `scale`/`crop` por cuadro, plantilla PNG más máscara con `alphamerge`, subtítulos ASS con libass.
- **Capturar** (botón con cámara): elemento, área, pantalla visible o página completa (`utils/page-capture.ts`, sin la UI de react-scan ni Agentation). **Editor de captura**: flecha, recuadro, círculo, resaltado, texto, desenfoque, fondos, espacio, esquinas, sombra, marco, marca de agua; copiar, descargar, guardar o enviar a Claude (`tipo: captura`).
- **Biblioteca**: http://localhost:4330/__react-scan/biblioteca (`packages/lens/capture-library.ts`), con capturas, grabaciones, videos editados y mockups, filtrados por tipo.

## Usarlo en relay (Wasin)

relay corre su frontend en Docker (`relay_frontend`, http://localhost:3010), así que no puede ver este repo ni correr `claude`. Por eso se instala así:

1. **El fork se copia a relay** con `./tools/sync-to-relay.sh`. El script copia `packages/scan/dist` y `package.json` a `relay/frontend/vendor/react-scan-lens/` y agrega esa carpeta a `.git/info/exclude`, así no entra en los commits. **Hay que volver a correrlo** cada vez que cambias algo en `packages/scan`, y después recargar Wasin.
2. **En el `vite.config.ts` de relay**, el plugin `reactScanLens()` cambia `import('react-scan')` por el fork, solo en el navegador y solo si existe esa carpeta. Sin la carpeta (otras personas, el server de rediseño) se usa el `react-scan` de npm como siempre. No debe tocar el entorno SSR (nitro): la primera versión, con `resolve.alias` y `optimizeDeps.include`, dejaba a nitro sin arrancar ("Vite environment nitro is unavailable").
3. **Mejorar requerimiento y los mockups con claude -p** los atiende el dev server del lens (:4330), que corre en tu máquina. react-scan llama a `http://<host>:4330` (se cambia con `window.__REACT_SCAN_LENS_API__`), y el plugin `lensCors()` acepta pedidos de orígenes `localhost` / `127.0.0.1`. **El playground del lens tiene que estar corriendo** mientras usas Wasin.
4. Agentation usa el mismo servidor :4747, así que sesiones, anotaciones e historial son los mismos que en el playground.

En relay, la toolbar propia de Agentation queda oculta y la reemplaza el menú de react-scan, igual que en el playground.

## Usarlo en el ERP

El ERP (`~/root/bookforce/erp`, Laravel + Inertia) corre Vite directo en la máquina (:5173), así que usa el fork **sin copias**:

- En su `vite.config.js`, el plugin `reactScanLens()` antepone a `resources/js/app.tsx` el import del fork (`/@fs/…/packages/scan/dist/index.mjs`) y `scan()`, solo en dev, solo en el navegador y solo si existe el repo del fork. `server.fs.allow` suma la carpeta del fork.
- Agentation ya estaba montado en `app.tsx` con el :4747.
- Los cambios del fork se ven al recargar, sin `sync-to-relay.sh`.
- Sus sesiones de Claude aparecen como "ERP" (`nombres.json`).

## Atributos que se guardan en cada anotación

| Atributo | Quién lo escribe | Para qué |
|---|---|---|
| `destino` | react-scan al enviar | Sesión destino (`*` = cualquiera, `__claude-p__` = generador local) |
| `tomadoPor` | hook / generador | Quién la tomó |
| `estado` | generador | `trabajando` mientras corre |
| `resumen` | `resolver` / generador | Qué se hizo; se muestra en el detalle |
| `react-scan` | react-scan | Contexto Mega (componentes, props, CSS, HTML) |
| `cambiosEnPagina` | editor visual | Cambios de estilo probados en el navegador |
| `capturaAntes` / `capturaDespues` | react-scan | Capturas del elemento |
| `comentarioOriginal` | Mejorar requerimiento | El texto antes de reemplazarlo |
| `tipo` | Pedir mockup | `mockup` o `implementar-mockup` |
| `modoMockup`, `referenciaMobbin`, `htmlComponente` | Pedir mockup | Datos del pedido |
| `enlaceMockup`, `archivoMockup`, `errorMockup` | generador / `resolver` | Resultado del mockup |

## Mapa de archivos

```
packages/lens/
  vite.config.ts                 registra los dos plugins de abajo
  requirement-assistant.ts       endpoint Mejorar requerimiento (claude -p + Jev)
  mockup-generator.ts            generador de mockups + historial
packages/scan/src/web/
  utils/format-annotation-detail.ts   salida por nivel (Compacto … Mega)
  utils/build-draft-annotation.ts     datos del elemento antes de crear la anotación
  utils/requirement-modes.ts          los 5 modos de Mejorar requerimiento
  utils/request-improved-requirement.ts
  utils/mockup-modes.ts, utils/request-mockup.ts
  utils/open-output-preview.ts
  utils/agentation-bridge.ts          botón Vista previa en el popup de Agentation
  views/toolbar/requirement-assistant-panel.tsx
  views/toolbar/output-preview-modal.tsx
  views/toolbar/mockup-request-modal.tsx
  views/toolbar/mockup-result-section.tsx
tools/claude/
  agentation-presence.mjs        hook de presencia/entrega + comando resolver
  nombre-sesion.md               comando /nombre-sesion
  mockup.md                      comando /mockup (enlazado en ~/.claude/commands/)
  mockup-prompt.ejemplo.md       ejemplo de ~/.config/agentation/mockup-prompt.md
  nombres.ejemplo.json           ejemplo de ~/.config/agentation/nombres.json
```

### Instalar los hooks en otra máquina

```sh
ln -s ~/root/personal/react-scan-lens/tools/claude/agentation-presence.mjs ~/.local/bin/agentation-presence.mjs
cp tools/claude/nombre-sesion.md ~/.claude/commands/
ln -s ~/root/personal/react-scan-lens/tools/claude/mockup.md ~/.claude/commands/mockup.md
mkdir -p ~/.config/agentation && cp tools/claude/nombres.ejemplo.json ~/.config/agentation/nombres.json
cp tools/claude/mockup-prompt.ejemplo.md ~/.config/agentation/mockup-prompt.md
```

Y en `~/.claude/settings.json`, agrega a `SessionStart`, `UserPromptSubmit` y `Stop`:

```json
{ "hooks": [{ "type": "command", "command": "node \"$HOME/.local/bin/agentation-presence.mjs\" 2>/dev/null || true", "timeout": 5 }] }
```

Las sesiones ya abiertas toman los hooks al reiniciarse, o después de entrar una vez a `/hooks`.

## Problemas conocidos

- **El watch de `packages/scan` se cuelga**: deja de recompilar sin avisar. Pasó después de un `git stash` y de ediciones seguidas. Síntoma: el cambio no aparece aunque recargues. Solución: corta la terminal 1 y vuelve a correr `pnpm --filter react-scan dev`. Para comprobarlo, busca en `packages/scan/dist/auto.global.js` un texto nuevo.
- **Puerto 5173 ocupado**: el kitchen-sink usa 5173 y ahí suele estar el ERP. El playground del lens usa 4330 y no choca.
- **Todo esto solo corre en el playground del lens**: los endpoints viven en su `vite.config.ts`. Para usarlo en otra app (relay, por ejemplo) hay que registrar `requirementAssistant()` y `mockupGenerator()` en su Vite.
- **`pkill -f` con nombres del proyecto** puede matar la propia shell que lo ejecuta. Mejor matar por PID (`ss -ltnp` para ver el puerto).

## Novedades (septiembre 2026)

- **Estado sobre el elemento**: trabajando (puntos y brillo), en cola, listo, y "esperando tu respuesta" en amarillo cuando Claude pregunta en el hilo. En elementos grandes queda solo el borde.
- **Preguntas con botones**: `agentation-presence.mjs responder <id> "pregunta" --opciones "A|B|C"` muestra las opciones como botones en el hilo y en la tarjeta.
- **Mockup listo**: tarjeta con vista previa, Abrir, Variar (3 variantes, más compacto, más aire, estados o texto libre), Pasar al código (pide la variante si hay varias) y Ocultar. Los mockups de otras rutas aparecen arriba a la derecha.
- **Envío rápido**: al anotar aparece una franja con Enviar, A la cola y Después; se envía sola a los 6 s (se apaga en Configuración).
- **Íconos**: pestaña Diseño en Configuración para elegir la librería y el estilo de mobbin-clone-pro. Va en cada anotación y en los mockups.
- **Referencias**: "Ver cómo lo hacen otros" en el popup busca pantallas reales en mobbin-clone y las adjunta.
- **Alarma de rendimiento**: aviso "Render lento" (más de 200 ms) con Enviar, A la cola o Ignorar por 1 a 6 h o para siempre.
- **Galería de componentes**: botón Guardar en el editor; galería en `/__react-scan/componentes`. Claude y los mockups la usan como referencia.
- **Editor**: presets de spacing, Size con arrastre, Radius con esquinas arrastrables, barra de tamaño de fuente, vista previa del grosor, modo lock (L), controles que se ocultan mientras editas, panel del lado opuesto al clic y plantilla de estilo (copiar el estilo de un elemento y pegarlo aquí, en todos los iguales o pedir a Claude que lo aplique en el proyecto).
