import type { CreateKind } from "./knowledge-types";

export const NODE_WIDTH_PX = 248;
export const NODE_HEIGHT_PX = 74;
export const COLUMN_X_PX = [0, 340, 700] as const;
export const ROW_GAP_PX = 16;
export const GROUP_GAP_PX = 46;
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2;
export const MAX_FIT_ZOOM = 1.1;
export const READABLE_ZOOM = 0.72;
export const ZOOM_STEP = 1.2;
export const WHEEL_ZOOM_RATE = 0.0015;
export const GRID_SIZE_PX = 22;
export const DRAG_THRESHOLD_PX = 3;
export const FIT_MARGIN_X_PX = 120;
export const FIT_MARGIN_Y_PX = 140;
export const FIT_LEFT_PX = 60;
export const FIT_LIFT_PX = 20;
export const EDGE_MIN_RUN_PX = 24;
export const EDGE_RADIUS_PX = 10;
export const MINIMAP_PADDING_PX = 40;
export const INITIAL_VIEW = { x: 80, y: 60, zoom: 1 };
export const POSITIONS_KEY_PREFIX = "lens-ws-knowledge-";
export const THOUSAND = 1000;
export const TEN_THOUSAND = 10_000;
export const PERCENT = 100;
export const FRONTMATTER_PATTERN = /^---\n[\s\S]*?\n---\n?/;

export const KIND_ICON: Record<string, string> = { instruction: "instructions", memory: "memory", skill: "skills", command: "commands", agent: "agents", app: "apps", hook: "hooks" };
export const SINGULAR: Record<string, string> = { instructions: "instrucción", memory: "memoria", skills: "skill", commands: "comando", agents: "subagente", apps: "app MCP", hooks: "hook" };
export const PLURAL: Record<string, string> = { instructions: "instrucciones", memory: "memorias", skills: "skills", commands: "comandos", agents: "subagentes", apps: "apps MCP", hooks: "hooks" };
export const GROUP_KIND: Record<string, CreateKind> = { instructions: "rule", memory: "memory", skills: "skill", commands: "command", agents: "agent" };
export const KIND_LABEL: Record<CreateKind, string> = { skill: "skill", command: "comando", agent: "subagente", rule: "regla", memory: "recuerdo" };
export const KIND_HINT: Record<CreateKind, { name: string; description: string; body: string }> = {
  skill: { name: "revisar-pr", description: "Cuándo usarla: al revisar un pull request…", body: "Pasos que Claude sigue cuando usa esta skill." },
  command: { name: "subir", description: "Qué hace el comando", body: "Lo que Claude debe hacer. $ARGUMENTS es lo que escribes después del comando." },
  agent: { name: "revisor-ui", description: "Cuándo delegarle trabajo", body: "Eres un especialista en… Tu trabajo es…" },
  rule: { name: "estilo-de-codigo", description: "De qué trata la regla", body: "La regla, escrita como instrucción para Claude." },
  memory: { name: "deploy-en-produccion", description: "Una línea que resume el recuerdo", body: "El detalle. Si es una preferencia, agrega el porqué." },
};
export const ADD_MENU: { kind: CreateKind; label: string; description: string }[] = [
  { kind: "skill", label: "Skill", description: "Una habilidad que Claude carga cuando la necesita" },
  { kind: "command", label: "Comando", description: "Un atajo que lanzas con /nombre" },
  { kind: "agent", label: "Subagente", description: "Un especialista al que Claude le delega" },
  { kind: "rule", label: "Regla", description: "Una instrucción fija del proyecto" },
  { kind: "memory", label: "Recuerdo", description: "Algo que Claude debe recordar de este proyecto" },
];
export const USER_SCOPE_KINDS = new Set<CreateKind>(["skill", "command", "agent"]);
export const REMOVABLE_KINDS = new Set(["skill", "command", "agent", "memory"]);
export const MEMORY_TYPES = [
  { value: "project", label: "Proyecto" },
  { value: "feedback", label: "Preferencia" },
  { value: "user", label: "Sobre ti" },
  { value: "reference", label: "Referencia" },
];
export const PICKER_MENU_GAP_PX = 8;
export const PICKER_VIEWPORT_MARGIN_PX = 12;
