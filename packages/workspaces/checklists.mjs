// Workspaces Next shows task lists and phased plans from Claude's answers as interactive checklists (the user ticks
// items; Claude can tick them too). These rules, appended to the system prompt of every run, teach Claude the format
// the UI understands and how to report progress on a list it already gave.
export const CHECKLIST_RULES = `Listas de tareas y fases (Workspaces las muestra como checklist interactivo):
- Cuando te pidan una lista de tareas, pendientes, pasos o un checklist, escríbela en markdown con casillas, una tarea por línea, corta y accionable: "- [ ] tarea" pendiente, "- [~] tarea" en curso, "- [x] tarea" lista.
- Cuando te pidan fases, etapas o un plan, pon un encabezado por fase ("### Fase 1: nombre") y justo debajo sus tareas con casillas. Entre el encabezado y las tareas, como mucho una línea de descripción.
- El usuario marca y desmarca casillas en la interfaz. Su mensaje siguiente trae un bloque "Avances que marqué en la lista:" con lo que cambió: tómalo como el estado real.
- Para marcar avance en una lista que ya diste, escribe solo las líneas que cambian, con el texto exacto de la tarea y su casilla nueva (por ejemplo "- [x] Configurar la base de datos"). No repitas la lista entera salvo que te lo pidan o cambie su contenido.
- Si tú mismo vas a ejecutar un plan de varios pasos, puedes llevar el avance con TodoWrite: esa lista también se ve en vivo.`;
