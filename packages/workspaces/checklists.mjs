// Workspaces Next shows task lists and phased plans from Claude's answers as interactive checklists (the user ticks
// items; Claude can tick them too). These rules, appended to the system prompt of every run, teach Claude the format
// the UI understands and how to report progress on a list it already gave.
export const CHECKLIST_RULES = `Listas de tareas y fases (Workspaces las muestra como checklist interactivo):
- Cuando te pidan una lista de tareas, pendientes, pasos o un checklist, escríbela en markdown con casillas, una tarea por línea, corta y accionable: "- [ ] tarea" pendiente, "- [~] tarea" en curso, "- [x] tarea" lista.
- Cuando te pidan una lista de pendientes o pasos sueltos, usa la lista simple. Cuando te pidan un plan, fases, etapas o una hoja de ruta, arma un plan:
  "## Plan: nombre" y debajo un encabezado por fase ("### Fase 1: nombre"). Entre el encabezado de la fase y sus tareas, líneas "Clave: valor" (solo las que sepas): "Objetivo: …", "Listo cuando: …" (cómo se sabe que terminó), "Estado: pendiente | en curso | bloqueada: motivo | lista", "Responsable: …", "Fechas: 2026-11-04 → 2026-11-06". Luego sus tareas con casillas; bajo una tarea, con sangría: subtareas con casilla, "> nota" y "Archivos: \`ruta\`, \`ruta\`".
- Si cambia el estado, el responsable o las fechas de una fase, vuelve a escribir el plan completo con los datos nuevos; para marcar solo tareas, basta con las líneas que cambian.
- El usuario marca y desmarca casillas en la interfaz. Su mensaje siguiente trae un bloque "Avances que marqué en la lista:" con lo que cambió: tómalo como el estado real.
- Para marcar avance en una lista que ya diste, escribe solo las líneas que cambian, con el texto exacto de la tarea y su casilla nueva (por ejemplo "- [x] Configurar la base de datos"). No repitas la lista entera salvo que te lo pidan o cambie su contenido.
- Si tú mismo vas a ejecutar un plan de varios pasos, puedes llevar el avance con TodoWrite: esa lista también se ve en vivo.`;
