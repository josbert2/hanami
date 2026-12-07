---
description: Pasada completa de Impeccable sobre una página o un cambio, con los pasos elegidos de una lista
argument-hint: [página, ruta, archivo o cambio que quieras mejorar]
---

Corre el flujo de la skill **impeccable** sobre esto: $ARGUMENTS

## 1. Objetivo

- Si `$ARGUMENTS` está vacío, preguntá con AskUserQuestion qué página, ruta, componente o cambio querés trabajar (opciones: las páginas o rutas que encuentres en el repo, más «Lo que cambié sin commitear»).
- Todo lo que venga después de la URL o la ruta es la queja del usuario («no se ve bonito», «huecos en la grilla»): pasala tal cual a cada paso como foco.
- Resolvé el objetivo a archivos concretos antes de seguir. Si es una URL de localhost, sin preguntar:
  1. Puerto → proceso: `ss -ltnp | grep :<puerto>`. Si no muestra PID, es Docker: `docker ps --format '{{.Names}}\t{{.Ports}}'` y `docker inspect <contenedor>` (label `com.docker.compose.project.working_dir` o los mounts) dan la carpeta del proyecto.
  2. Ruta → archivo: buscá la ruta en el router del proyecto (`routes/web.php`, `app/`, `pages/`, `src/routes`…) hasta llegar a la página o componente.
  3. Decí en una línea qué proyecto y qué archivo quedaron, y seguí.

## 2. Antes de tocar nada

Tres chequeos rápidos, en paralelo:

- **¿Otra sesión está en lo mismo?** Mirá la hora de modificación del archivo (`stat -c %y`), si tiene cambios sin commitear (`git status --short <archivo>`) y si hay un critique de hoy en `.impeccable/critique/` para ese objetivo. Si el archivo cambió en los últimos 15 minutos y no fuiste vos, frená y preguntá con AskUserQuestion: esperar, seguir igual, o seguir sobre la revisión que ya existe.
- **¿Ya hay un critique reciente?** Si hay uno de hoy, sin `closed: true`, y el archivo no cambió desde entonces (su `target_fingerprint` contra `sha256sum` del archivo), no lo vuelvas a correr: usalo como critique y saltá ese paso.
- **Login:** si la página pide sesión, buscá el usuario de prueba en este orden: `ver_credenciales`, el CLAUDE.md del proyecto, `.env` (`*_PASSWORD`, `*_USER`) y los seeders (`database/seeders`, `seed*`). Cuando lo encuentres, guardalo con `guardar_credencial` y no lo escribas en el chat. A los subagentes pasales de dónde leer la clave, nunca la clave.

## 3. Elegir los pasos

Primero una pregunta (AskUserQuestion, una sola opción):

- **Pasada completa (Recomendado):** critique, audit, layout, typeset, harden, adapt y polish.
- **Solo evaluar:** critique y audit, sin tocar código.
- **Elegir pasos:** abre la lista.

Si elige «Elegir pasos», una sola llamada a AskUserQuestion con estas 4 preguntas, todas `multiSelect: true`:

| Pregunta (header) | Opciones |
|---|---|
| Evaluar | `critique` (revisión de UX con puntaje) · `audit` (a11y, rendimiento, responsive) · `shape` (planear UX antes de tocar código) · `clarify` (textos, etiquetas y errores) |
| Ajustar | `layout` (espaciado, ritmo, jerarquía) · `typeset` (tipografía) · `colorize` (color con intención) · `distill` (sacar lo que sobra) |
| Expresión | `animate` (movimiento con propósito) · `delight` (detalles con personalidad) · `bolder` (subir el tono) · `quieter` (bajar el tono) |
| Terminar | `harden` (errores, bordes, i18n) · `adapt` (pantallas y dispositivos) · `optimize` (rendimiento de UI) · `polish` (pasada final) |

Si elige `bolder` y `quieter` a la vez, preguntá cuál de los dos.

## 4. Ejecutar

Corré los pasos elegidos **en este orden**, aunque los haya marcado en otro:

`shape → critique → audit → clarify → distill → layout → typeset → colorize → bolder/quieter → animate → delight → harden → adapt → optimize → polish`

Para cada paso:

1. Invocá la skill con `Skill(impeccable, "<paso> <objetivo>")` y seguí su playbook completo. El setup de la skill (`scripts/impeccable context`) se corre una sola vez, en el primer paso.
2. Lo que encuentren `critique` y `audit` alimenta los pasos siguientes: no arregles dos veces lo mismo.
   - Las preguntas del final del critique se hacen **una sola vez**, todas juntas en una llamada a AskUserQuestion (prioridad, tono y alcance). Con «Pasada completa» el alcance ya está elegido: no lo vuelvas a preguntar.
   - Los subagentes del critique (A y B) solo miran: pestaña nueva con `isolatedContext`, sin clics que cambien datos, capturas con `filePath`. Pasales la queja del usuario y la rúbrica por ruta.
   - Cada paso que edita lee el critique guardado en `.impeccable/critique/` y ataca sus findings, empezando por P0 y P1.
3. Llevá el avance con TodoWrite, un ítem por paso.
4. Al cerrar cada paso, una línea: qué cambió y en qué archivos.

## 5. Reglas que mandan sobre la skill

- Si el objetivo es diseño nuevo (pantalla o sección que no existe), primero mockup con `/mockup` y esperá el OK antes de construir.
- Nada de clics de prueba en las apps vivas del usuario: verificá en una página aparte (`new_page` con `isolatedContext`).
- Capturas: datos con script o `image-summarizer`; juicio de diseño solo con recortes `*.ojo.png`.
- Minimalista: sin glow, sin bordes animados, sin gradientes de relleno. Tokens semánticos, nunca colores raw.
- Antes del primer cambio, averiguá si la URL sirve un dev server (recarga solo) o un build (hay que compilar): mirá el CLAUDE.md del proyecto y el proceso del puerto. Si es build, compilá después de cada paso que edita y antes de verificar.
- Commit solo de tus hunks, en la rama actual, con `Co-Authored-By`. Nada de deploys sin confirmar.

## 6. Cierre

Resumen corto: pasos hechos, qué cambió en cada uno, lo que quedó afuera y por qué. Los pendientes reales van a Tareas.
