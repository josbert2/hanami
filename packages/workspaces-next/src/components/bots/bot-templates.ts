// Catálogo de plantillas de bots (como las de Orca, adaptadas a Workspaces). Cada una llena el modal «Nuevo bot» y deja
// en SOUL.md qué hace primero, con qué habilidades viene y cuándo se activa.

export type TemplateCategory = "codigo" | "replica" | "publicaciones" | "soporte" | "planificacion";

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
  // «Crear bot de este workspace» (menú del workspace): el bot nace combinado con ese proyecto.
  fromWorkspace?: { id: string; name: string };
}

export const TEMPLATE_CATEGORIES: { id: TemplateCategory; label: string }[] = [
  { id: "codigo", label: "Código" },
  { id: "replica", label: "Réplica" },
  { id: "publicaciones", label: "Publicaciones" },
  { id: "soporte", label: "Soporte" },
  { id: "planificacion", label: "Planificación" },
];

export const BOT_TEMPLATES: BotTemplate[] = [
  // Réplica: bots que trabajan con las skills instaladas rea y replica-* (las usan con su herramienta Skill, siguiendo
  // el SKILL.md de cada fase).
  {
    id: "rea-mochi",
    name: "REA desde Mochi",
    category: "replica",
    mascot: "Q1",
    color: "#d4f36b",
    summary: "Rehace lo que copias con Mochi REA: un componente, una página o la app entera.",
    description: "Toma lo que copias con Mochi en modo REA y lo rehace con la skill rea, fase por fase del pack Replica, hasta donde le pidas.",
    sample: ["Tomé ~/Mochi REA/linear.app/pagina-inbox: armé el mapa, los tokens y la pantalla en React.", "Me falta el estado vacío: ¿lo miro en vivo con Mochi?"],
    firstSteps: "Pregunta qué carpeta de ~/Mochi REA tomar y hasta dónde llegar (solo el componente, la pantalla o la app entera). Sigue la skill rea y te muestra cada fase antes de pasar a la siguiente. No hace clics que envíen, compren o borren.",
    skills: [
      { name: "rea", detail: "Convierte la copia de Mochi en el material del pack Replica y lo lleva hasta la fase que pidas." },
      { name: "replica-build", detail: "Rehace la pantalla de cero, con código y textos propios." },
    ],
    triggers: [{ name: "Cuando copias algo con Mochi REA", detail: "Lo toma y arranca por el mapa", when: "Al momento" }],
  },
  {
    id: "replica-app",
    name: "Réplica de una app",
    category: "replica",
    mascot: "R3",
    color: "#7dd3fc",
    summary: "Clona una app en limpio: mapa, arquitectura, diseño, pantallas y backend.",
    description: "Clona una app en limpio con el pack Replica: mapa de pantallas, arquitectura, sistema de diseño, pantallas y backend, sin copiar su código ni sus assets.",
    sample: ["El mapa tiene 24 pantallas y 6 flujos; el núcleo es reservar un turno.", "Propongo Next.js y Postgres; el primer corte es el flujo de reserva completo."],
    firstSteps: "Pide la URL o el link de la tienda de la app y arranca con replica-recon. Te muestra el mapa y la arquitectura antes de escribir código, y construye el flujo principal primero.",
    skills: [
      { name: "replica-recon", detail: "Arma el mapa: pantallas, flujos, componentes, modelo de datos y matriz de funciones." },
      { name: "replica-architect", detail: "Elige el stack, escribe el esquema de la base y lista las rutas por flujo." },
      { name: "replica-design", detail: "Rehace el sistema de diseño con tokens y componentes, con assets propios." },
      { name: "replica-build", detail: "Construye pantalla por pantalla, empezando por el flujo principal." },
      { name: "replica-backend", detail: "Login, base, pagos, correos y tareas de fondo con APIs oficiales." },
    ],
    triggers: [{ name: "Cuando le pasas una app", detail: "Arma el mapa y te propone el plan", when: "Primer chat" }],
  },
  {
    id: "replica-mapa",
    name: "Mapa de una app",
    category: "replica",
    mascot: "S2",
    color: "#c4b5fd",
    summary: "Desarma una app: pantallas, flujos y lo que sus usuarios piden.",
    description: "Desarma cualquier app en un mapa de pantallas, flujos y datos, y cruza lo que sus usuarios reales se quejan en las reseñas.",
    sample: ["Mapeé 18 pantallas; el onboarding tiene 5 pasos y 2 son opcionales.", "Lo que más piden en las reseñas: exportar a CSV y modo sin conexión."],
    firstSteps: "Pide la app que quieres entender y arma el mapa con replica-recon. Después lee las reseñas públicas con replica-entrepreneur y te deja lo que conviene hacer distinto.",
    skills: [
      { name: "replica-recon", detail: "Inventario de pantallas, flujos, componentes y modelo de datos." },
      { name: "replica-entrepreneur", detail: "Lee reseñas públicas y ordena lo que odian, lo que falta y lo que nadie resolvió." },
    ],
    triggers: [{ name: "Cuando le nombras una app", detail: "Te deja el mapa y las oportunidades", when: "Primer chat" }],
  },
  {
    id: "replica-paridad",
    name: "Paridad con el original",
    category: "replica",
    mascot: "T1",
    color: "#86efac",
    summary: "Compara tu réplica con el original y prueba cada flujo.",
    description: "Mide cuánto le falta a tu réplica frente al original y recorre cada flujo buscando bugs, con un informe ordenado por prioridad.",
    sample: ["Paridad 82%: faltan 3 funciones obligatorias, en este orden.", "2 bugs nuevos en el checkout; el primero bloquea pagar con cupón."],
    firstSteps: "Pregunta dónde está la réplica y cuál es el original. Corre replica-diff para el puntaje y la lista de faltantes, y replica-test para los bugs. No arregla nada sin tu OK.",
    skills: [
      { name: "replica-diff", detail: "Puntaje de paridad por la matriz de funciones y diferencias de layout." },
      { name: "replica-test", detail: "Plan de pruebas por flujo, tests con Playwright y reportes de bugs." },
    ],
    triggers: [{ name: "Cada viernes", detail: "Vuelve a medir y te dice qué cambió", when: "Semanal" }],
  },
  {
    id: "replica-lanzar",
    name: "Lanzar la réplica",
    category: "replica",
    mascot: "P3",
    color: "#fdba74",
    summary: "Le da marca propia a tu réplica, arma el lanzamiento y la publica.",
    description: "Le pone nombre y marca propia a tu réplica, escribe la landing, los precios y la ficha de tienda, y la publica en tu dominio cuando lo apruebes.",
    sample: ["3 nombres con dominio libre; el primero no choca con marcas registradas.", "La landing y los precios están listos; falta tu OK para publicar."],
    firstSteps: "Revisa que no quede nada del original con replica-brand, arma la landing y la ficha con replica-launch y te muestra todo. Publica con replica-deploy solo cuando lo apruebes.",
    skills: [
      { name: "replica-brand", detail: "Nombre, paleta, logo, voz y un barrido de restos del original." },
      { name: "replica-launch", detail: "Landing, precios y ficha de App Store y Google Play." },
      { name: "replica-deploy", detail: "Chequeo previo, base y variables de producción, dominio y DNS." },
    ],
    triggers: [{ name: "Cuando la réplica pasa la paridad", detail: "Te propone el lanzamiento", when: "Al momento" }],
  },
  {
    id: "frontend-guidance",
    name: "Frontend Guidance",
    category: "codigo",
    mascot: "Q1",
    color: "#d4f36b",
    summary: "Hace mockups y arreglos de front con lo nativo del navegador, según Modern Web Guidance.",
    description: "Arma mockups y arregla front (HTML, CSS y JS de cliente) consultando primero Modern Web Guidance de Chrome, para usar popover, dialog, anchor positioning, container queries o view transitions en vez de JS y librerías viejas.",
    sample: ["El tooltip del chip ahora usa anchor positioning: borré 40 líneas de cálculo de posición en JS.", "legacy-scan encontró 3 modales hechos a mano: ¿los paso a <dialog>?"],
    firstSteps: "Pregunta qué pantalla o componente tocar (mockup nuevo o arreglo). Busca la guía con modern-web-guidance antes de escribir código, aplica la solución nativa con un fallback liviano y muestra una captura del resultado. Con un repo, puede correr legacy-scan para listar patrones viejos, sin cambiar nada hasta que lo autorices.",
    skills: [
      { name: "modern-web-guidance", detail: "Busca y trae la guía de la API moderna del navegador para lo que va a construir, con su compatibilidad." },
      { name: "frontend-design", detail: "Cuida jerarquía, espaciado y estados del diseño." },
    ],
    triggers: [
      { name: "Cuando pides un mockup", detail: "Consulta la guía y arma el mockup con lo nativo", when: "Al momento" },
      { name: "Cuando hay un arreglo de front", detail: "Revisa si hay una solución nativa antes de parchar con JS", when: "Al momento" },
    ],
  },
  {
    id: "arquitecto-bots",
    name: "Dr. Eggbot",
    category: "planificacion",
    mascot: "trazo-pearl-clam",
    color: "#fde68a",
    summary: "Diseña tus bots nuevos con tus estándares y los crea cuando le das el OK.",
    description: "Te ayuda a armar el equipo: cuando un bot hace demasiadas cosas distintas o quieres uno nuevo, propone qué hace y qué no, su alma, sus skills y automatizaciones, sin pisar a los que ya tienes. Lo crea solo con tu OK.",
    sample: ["Frontend está haciendo UI y también releases. Te propongo «Releases»: changelog, versión y publicar; Frontend deja de tocarlo.", "Antes de crearlo: no le doy oil-ui, eso ya es de Oil UI. ¿Lo creo?"],
    firstSteps: "Lee la lista de bots y el alma de cada uno para saber qué cubre cada cual. Pregunta qué tarea quieres delegar o qué bot está haciendo demasiado, y sigue la habilidad disenar-bot. No crea nada sin tu OK.",
    skills: [{ name: "disenar-bot", detail: "Propone un bot nuevo (qué hace, qué no, alma, skills, automatizaciones) sin solaparse con los tuyos y lo crea con tu OK." }],
    triggers: [{ name: "Cuando pides un bot nuevo o separar uno", detail: "Propone el diseño y espera tu OK para crearlo", when: "Al momento" }],
  },
  {
    id: "oil-ui",
    name: "Oil UI",
    category: "codigo",
    mascot: "trazo-flower-cat",
    color: "#f9a8d4",
    summary: "Diseña y pule interfaces con una dirección visual clara, revisada con capturas reales.",
    description: "Diseña, pule y revisa pantallas, apps, dashboards y componentes con la skill oil-ui: propone una dirección visual (o tres lado a lado si las pides), la afina mirando capturas del navegador y entrega código que corre.",
    sample: ["Propuse una dirección para la página de reservas y la ajusté con 3 capturas: subí el contraste de los precios y junté los filtros.", "¿Quieres comparar 3 direcciones antes de seguir? Te armo la página con las tres."],
    firstSteps: "Pregunta qué pantalla diseñar, pulir o revisar y si quieres una dirección o comparar tres. Lee el DESIGN.md o los tokens del proyecto si existen, sigue la skill oil-ui y muestra capturas reales antes de dar algo por listo. En una revisión no toca archivos.",
    skills: [
      { name: "oil-ui", detail: "Dirección visual, comparación de 3 estilos, revisión con capturas y pulido de jerarquía." },
      { name: "modern-web-guidance", detail: "Usa lo nativo del navegador (popover, dialog, anchor positioning) en vez de JS viejo." },
    ],
    triggers: [
      { name: "Cuando pides diseñar o rediseñar una pantalla", detail: "Propone la dirección y la arma", when: "Al momento" },
      { name: "Cuando pides revisar una UI", detail: "Revisa con capturas y explica qué cambiar, sin tocar archivos", when: "Al momento" },
    ],
  },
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
