// Catálogo de plantillas de bots (como las de Orca, adaptadas a Workspaces). Cada una llena el modal «Nuevo bot» y deja
// en SOUL.md qué hace primero, con qué habilidades viene y cuándo se activa.

export type TemplateCategory = "codigo" | "publicaciones" | "soporte" | "planificacion";

export interface BotTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  mascot: string;
  color: string;
  summary: string;
  description: string;
  sample: string[];
  firstSteps: string;
  skills: { name: string; detail: string }[];
  triggers: { name: string; detail: string; when: string }[];
}

export interface BotDraft {
  name: string;
  description: string;
  mascot: string;
  color: string;
  template?: Pick<BotTemplate, "id" | "firstSteps" | "skills" | "triggers">;
}

export const TEMPLATE_CATEGORIES: { id: TemplateCategory; label: string }[] = [
  { id: "codigo", label: "Código" },
  { id: "publicaciones", label: "Publicaciones" },
  { id: "soporte", label: "Soporte" },
  { id: "planificacion", label: "Planificación" },
];

export const BOT_TEMPLATES: BotTemplate[] = [
  {
    id: "revision-pr",
    name: "Revisión de PR",
    category: "codigo",
    mascot: "B1",
    color: "#7dd3fc",
    summary: "Revisa los PR que te piden revisar y lista los cambios riesgosos.",
    description: "Revisa los pull requests que te piden revisar y lista los cambios riesgosos.",
    sample: ["#412: el contador de reintentos nunca se reinicia, así que una segunda caída corta los reintentos.", "Ningún test cubre el camino nuevo del timeout."],
    firstSteps: "Pregunta qué repos cubrir, revisa los PR abiertos que esperan tu revisión y deja lo que encuentra acá, con archivo y línea. No comenta en GitHub hasta que lo autorices.",
    skills: [{ name: "revisar-pr", detail: "Revisa el diff por cambios de comportamiento, tests faltantes y ediciones riesgosas." }],
    triggers: [{ name: "Cuando te piden revisar un PR", detail: "Lo revisa y avisa acá", when: "Primer chat" }],
  },
  {
    id: "investigar-bug",
    name: "Investigar un bug",
    category: "codigo",
    mascot: "E1",
    color: "#86efac",
    summary: "Reproduce un bug reportado y encuentra dónde empieza.",
    description: "Toma un bug reportado, lo reproduce en un workspace y encuentra el commit o la línea donde empieza.",
    sample: ["Lo reproduje: falla solo con la sesión vacía.", "Empieza en workspace-list.tsx:77, desde el commit 3228abe3."],
    firstSteps: "Pide el reporte o el link, arma los pasos para reproducirlo y busca dónde empieza. Propone el arreglo, pero no lo aplica sin tu OK.",
    skills: [{ name: "reproducir-bug", detail: "Reproduce el fallo y acota el commit que lo introdujo." }],
    triggers: [{ name: "Cuando llega un bug nuevo", detail: "Lo reproduce y te deja el diagnóstico", when: "Al momento" }],
  },
  {
    id: "dependencias",
    name: "Dependencias",
    category: "codigo",
    mascot: "G1",
    color: "#f9a8d4",
    summary: "Busca paquetes viejos o vulnerables y propone actualizarlos.",
    description: "Revisa los paquetes de cada repo, marca los viejos o vulnerables y propone actualizaciones de a una.",
    sample: ["vite 6.1 tiene un aviso de seguridad; la 6.3 lo arregla sin cambios de API.", "3 paquetes más están atrasados, ninguno crítico."],
    firstSteps: "Lista los repos con package.json, corre la auditoría y te muestra qué conviene actualizar primero. No toca el lockfile sin tu OK.",
    skills: [{ name: "actualizar-dependencias", detail: "Cruza versiones con avisos de seguridad y notas de cambios." }],
    triggers: [{ name: "Cada lunes", detail: "Revisa los repos y te deja el resumen", when: "Semanal" }],
  },
  {
    id: "trabajo-sin-revisar",
    name: "Trabajo sin revisar",
    category: "codigo",
    mascot: "K2",
    color: "#fde047",
    summary: "Lista diaria del trabajo de agentes que nadie miró todavía.",
    description: "Junta lo que los agentes terminaron en tus workspaces y que todavía nadie revisó.",
    sample: ["Ayer quedaron 4 sesiones sin revisar: 2 en Wasin y 2 en Lens-Mochi.", "La de Wasin cambió la API de pagos; conviene mirarla primero."],
    firstSteps: "Recorre las sesiones de las últimas 24 horas, separa las que tienen cambios sin revisar y te las ordena por riesgo.",
    skills: [{ name: "resumen-de-estado", detail: "Resume cada sesión en una línea con lo que cambió." }],
    triggers: [{ name: "Cada mañana", detail: "Te deja la lista del día", when: "Diario" }],
  },
  {
    id: "limpieza-workspaces",
    name: "Limpieza de workspaces",
    category: "codigo",
    mascot: "H2",
    color: "#fdba74",
    summary: "Encuentra workspaces terminados o abandonados y ofrece borrarlos.",
    description: "Encuentra workspaces terminados o abandonados, te muestra qué tienen y ofrece archivarlos.",
    sample: ["Emular · E lleva 3 semanas sin actividad y su rama ya se mergeó.", "¿Lo archivo?"],
    firstSteps: "Lista los workspaces sin actividad reciente, revisa si su trabajo ya se subió y te pregunta uno por uno. Nunca borra sin tu OK.",
    skills: [{ name: "limpieza-workspaces", detail: "Cruza actividad, ramas y cambios sin subir." }],
    triggers: [{ name: "Cada viernes", detail: "Te propone qué archivar", when: "Semanal" }],
  },
  {
    id: "chequeo-seguridad",
    name: "Chequeo de seguridad",
    category: "codigo",
    mascot: "M1",
    color: "#94a3b8",
    summary: "Revisa lo mergeado buscando secretos filtrados y código riesgoso.",
    description: "Revisa lo que se mergeó buscando secretos filtrados, permisos de más y código riesgoso.",
    sample: ["El commit 9f2a1c sube un .env con una clave de prueba.", "Recomiendo rotarla y agregar .env al .gitignore."],
    firstSteps: "Revisa los merges recientes de cada repo y te avisa solo si encuentra algo. No reescribe historial ni rota claves por su cuenta.",
    skills: [{ name: "chequeo-seguridad", detail: "Busca claves, tokens y credenciales en los diffs." }],
    triggers: [{ name: "Después de cada merge", detail: "Revisa el diff y avisa si hay algo", when: "Al momento" }],
  },
  {
    id: "listo-publicar",
    name: "Listo para publicar",
    category: "publicaciones",
    mascot: "I1",
    color: "#86efac",
    summary: "Sigue lo que bloquea la próxima versión de Mochi Lens.",
    description: "Sigue lo que falta para la próxima versión: tareas abiertas, tests rojos y cambios sin subir.",
    sample: ["Faltan 2 cosas para publicar: el test de sync falla y hay un cambio sin subir en workspaces-next."],
    firstSteps: "Pregunta qué versión sigue, revisa tareas, tests y ramas, y te deja la lista de bloqueos. No publica nada.",
    skills: [{ name: "listo-para-publicar", detail: "Cruza tareas, CI y ramas para ver qué bloquea." }],
    triggers: [{ name: "Cuando abres una versión", detail: "Arma la lista de bloqueos", when: "Primer chat" }],
  },
  {
    id: "notas-version",
    name: "Notas de versión",
    category: "publicaciones",
    mascot: "O1",
    color: "#c4b5fd",
    summary: "Escribe las notas de versión a partir de los commits.",
    description: "Lee los commits desde la última versión y escribe notas claras para quien usa la app.",
    sample: ["Nuevo: crear bots con mascota y memoria.", "Arreglado: la barra colapsada volvía a verse bien."],
    firstSteps: "Lee los commits desde la última etiqueta, los agrupa en nuevo, mejorado y arreglado, y te deja el borrador para editar.",
    skills: [{ name: "notas-de-version", detail: "Convierte commits en notas legibles, sin jerga interna." }],
    triggers: [{ name: "Antes de publicar", detail: "Te deja el borrador", when: "Por versión" }],
  },
  {
    id: "bandeja-soporte",
    name: "Bandeja de soporte",
    category: "soporte",
    mascot: "D1",
    color: "#5eead4",
    summary: "Ordena los pedidos que llegan y propone respuestas.",
    description: "Lee los pedidos que llegan, los ordena por urgencia y propone una respuesta para cada uno.",
    sample: ["3 pedidos nuevos: uno urgente (no pueden entrar) y dos dudas de uso.", "Te dejé respuestas listas para revisar."],
    firstSteps: "Pregunta de dónde llegan los pedidos, los ordena y redacta respuestas. No envía nada sin tu OK.",
    skills: [{ name: "ordenar-issues", detail: "Clasifica por urgencia y tema, y detecta repetidos." }],
    triggers: [{ name: "Cuando llega un pedido", detail: "Lo ordena y propone respuesta", when: "Al momento" }],
  },
  {
    id: "preguntas-frecuentes",
    name: "Preguntas frecuentes",
    category: "soporte",
    mascot: "J1",
    color: "#f5f5f4",
    summary: "Junta las dudas que se repiten y arma la guía.",
    description: "Detecta las preguntas que se repiten y mantiene al día una guía de respuestas.",
    sample: ["«¿Cómo conecto Codex?» salió 5 veces esta semana.", "Agregué la respuesta a la guía."],
    firstSteps: "Revisa los pedidos de soporte del último mes, agrupa los repetidos y te propone las primeras entradas de la guía.",
    skills: [{ name: "temas-de-feedback", detail: "Agrupa preguntas parecidas y redacta respuestas cortas." }],
    triggers: [{ name: "Cada semana", detail: "Actualiza la guía con lo nuevo", when: "Semanal" }],
  },
  {
    id: "resumen-diario",
    name: "Resumen del día",
    category: "planificacion",
    mascot: "F1",
    color: "#a78bfa",
    summary: "Cada mañana te dice qué quedó, qué sigue y qué está trabado.",
    description: "Cada mañana te dice qué quedó hecho ayer, qué sigue hoy y qué está trabado.",
    sample: ["Ayer: 3 tareas cerradas en Wasin.", "Hoy: reiniciar Workspaces y elegir la variante de Bots.", "Trabado: el deploy espera tu OK."],
    firstSteps: "Lee tus tareas, sesiones y pendientes, y te deja el primer resumen. Pregunta a qué hora lo quieres.",
    skills: [{ name: "resumen-de-estado", detail: "Cruza tareas, sesiones y avisos en un resumen corto." }],
    triggers: [{ name: "Cada mañana", detail: "Te deja el resumen", when: "Diario" }],
  },
  {
    id: "plan-semana",
    name: "Plan de la semana",
    category: "planificacion",
    mascot: "T1",
    color: "#7dd3fc",
    summary: "Arma el plan de la semana con lo pendiente de cada proyecto.",
    description: "Arma el plan de la semana con lo pendiente de cada proyecto y te avisa lo que se atrasa.",
    sample: ["Esta semana: terminar Bots, publicar la versión y limpiar workspaces viejos.", "Lo de Tecnomarket se atrasó 3 días."],
    firstSteps: "Revisa tus proyectos y tareas abiertas, propone el plan por días y lo ajusta contigo antes de guardarlo.",
    skills: [{ name: "spec-de-una-pagina", detail: "Reparte lo pendiente por días según prioridad y fecha." }],
    triggers: [{ name: "Cada lunes", detail: "Te propone el plan", when: "Semanal" }],
  },
];

export const draftOf = (template: BotTemplate): BotDraft => ({
  name: template.name,
  description: template.description,
  mascot: template.mascot,
  color: template.color,
  template: { id: template.id, firstSteps: template.firstSteps, skills: template.skills, triggers: template.triggers },
});
