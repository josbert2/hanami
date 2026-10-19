export const MODE_LABELS: Record<string, string> = { rediseno: "Rediseño", variantes: "Variantes", estados: "Estados", tamanos: "Tamaños" };

export const DEVICES = [
  { id: "auto", label: "Libre", width: 0 },
  { id: "mobile", label: "Móvil", width: 390 },
  { id: "tablet", label: "Tablet", width: 768 },
  { id: "desktop", label: "Escritorio", width: 1280 },
] as const;

// One click adds a ready-made request to the change; they can be combined and edited before sending.
export const QUICK_ACTIONS = [
  { id: "polish", label: "Pulir la UI", text: "Pule la UI: jerarquía, espaciado, alineación y contraste, sin cambiar la idea." },
  { id: "data", label: "Datos reales", text: "Reemplaza los datos de relleno por datos realistas del proyecto (nombres, cifras, fechas creíbles), incluidos casos largos." },
  { id: "states", label: "Agregar estados", text: "Agrega los estados que falten: vacío (con la forma de su pantalla), cargando, error y con texto largo, cada uno rotulado." },
  { id: "variant", label: "Otra variante", text: "Agrega una variante más, distinta de las que hay, rotulada como la siguiente." },
  { id: "responsive", label: "Responsive", text: "Haz que se vea bien a 390, 768 y 1280 px." },
  { id: "light", label: "Modo claro", text: "Agrega su versión en modo claro al lado de la oscura, con los mismos tokens." },
  { id: "motion", label: "Microinteracciones", text: "Agrega hovers, focos y transiciones cortas (CSS, menos de 200 ms) donde ayuden." },
  { id: "a11y", label: "Accesibilidad", text: "Revisa accesibilidad: contraste, etiquetas, foco visible y tamaños de toque." },
] as const;

export const EFFORT_LABELS: Record<string, string> = { low: "Bajo", medium: "Medio", high: "Alto", xhigh: "Muy alto", max: "Máximo" };
export const DEFAULT_EFFORT = "high";
export const MODEL_KEY = "model";
export const EFFORT_KEY = "effort";

// no-ai-slop goes with every request unless it's taken off by hand.
export const DEFAULT_SKILLS = ["no-ai-slop", "impeccable"];

export const POPOVER_GAP_PX = 8;
export const VIEWPORT_MARGIN_PX = 12;
// Lists longer than this get a search box.
export const SEARCH_THRESHOLD = 7;

export const MODE_FILTERS =[{ id: "all", label: "Todos" }, ...Object.entries(MODE_LABELS).map(([id, label]) => ({ id, label }))];

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
export const IMAGES_MAX = 6;
export const IMAGE_MAX_BYTES = 8 * 1024 * 1024;

// The Workspaces agent that fits each kind of mockup, picked by default (the user can change it).
export const AGENT_FOR_MODE: Record<string, string> = { variantes: "mockups-en-variantes", rediseno: "disenador", estados: "estados-de-pantalla", tamanos: "responsive" };
const DESIGN_AGENT_IDS = ["mockups-en-variantes", "disenador", "estados-de-pantalla", "responsive", "critico-de-diseno", "cazador-de-referencias", "de-captura-a-mockup", "motion", "copy"];
export const isDesignAgent = (agentId: string) => DESIGN_AGENT_IDS.includes(agentId);

// The request line that hands it to the chosen agents, the way Workspaces routes a request to its agents.
export const agentsLine = (agents: { id: string; name: string }[]) =>
  agents.length ? `Pásale este pedido a ${agents.length === 1 ? "este agente de Workspaces" : "estos agentes de Workspaces"} con la herramienta Agent y su subagent_type, y usa lo que devuelvan: ${agents.map((agent) => `«${agent.name}» (subagent_type "${agent.id}")`).join(", ")}.` : "";

// «Que decida Mochi» in the skills picker: a marker in the list, not a real skill.
export const AUTO_SKILLS = "__auto__";

// The request line for the skills: the ones picked by hand, and if asked, let the agent choose the right ones too.
export const skillsLine = (skills: string[]) => {
  const named = skills.filter((skill) => skill !== AUTO_SKILLS);
  const isAuto = skills.includes(AUTO_SKILLS);
  return [
    named.length ? `Carga con la herramienta Skill: ${named.join(", ")}.` : "",
    // Impeccable brings a detector with no LLM: the mockup goes through it before it's handed over.
    named.includes("impeccable") ? "Usa impeccable como vara de calidad y, antes de entregar, pasa el mockup por su detector: `~/.claude/skills/impeccable/scripts/impeccable detect <ruta del mockup.html> --no-advisory`. Arregla lo que marque salvo que choque con las reglas del proyecto, y dime en una línea qué arreglaste." : "",
    isAuto ? `Además, revisa las skills instaladas y carga con la herramienta Skill las que mejor sirvan para este pedido${named.length ? " (aparte de esas)" : ""}; dime cuáles usaste.` : "",
  ]
    .filter(Boolean)
    .join("\n");
};
