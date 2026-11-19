// Bunker: a sandbox to read and try the Replica skills (github.com/Jakeschincariol/replica-skill). It runs in its own
// workspace, ~/bunker, with the docs copied to ~/bunker/docs and every skill's output in ~/bunker/replica.
export const BUNKER_FOLDER = "/bunker";
export const BUNKER_DOCS = "docs";
export const BUNKER_OUTPUT = "replica";
export const BUNKER_STEP_KEY = "lens-bunker-step";
export const BUNKER_RUNS_KEY = "lens-bunker-runs";

export interface BunkerStep {
  id: string;
  title: string;
  summary: string;
  example: string;
  // The same stage aimed at one app ({app} is its URL or name), for the guided clone in a Bunker session.
  clone: string;
}

export const BUNKER_INTRO = { id: "intro", title: "Cómo funciona", summary: "Las 11 etapas, el orden y la letra chica." };

// In order: each one reads what the one before wrote in replica/.
export const BUNKER_STEPS: BunkerStep[] = [
  { id: "replica-recon", title: "Recon", summary: "Desarma la app: pantallas, flujos, componentes y modelo de datos.", example: "https://cal.com", clone: "{app}" },
  { id: "replica-architect", title: "Arquitectura", summary: "Elige el stack, escribe el esquema de la base y la API.", example: "Usa el recon de replica/ y propón el stack más simple.", clone: "Arma la arquitectura del clon de {app} con el recon de replica/ y el stack más simple." },
  { id: "replica-design", title: "Diseño", summary: "Rehace el sistema de diseño como tokens, con recursos propios.", example: "Saca los tokens de las capturas de replica/screens.", clone: "Saca el sistema de diseño de {app} como tokens, con recursos propios." },
  { id: "replica-build", title: "Build", summary: "Construye la app pantalla por pantalla desde el recon.", example: "Arma el shell y el flujo principal primero.", clone: "Construye el clon de {app}: primero el shell y el flujo principal." },
  { id: "replica-backend", title: "Backend", summary: "Login, base de datos, pagos e integraciones.", example: "Agrega login con email y la base en Postgres.", clone: "Agrega el backend del clon de {app}: login, base de datos y lo que pida el recon." },
  { id: "replica-test", title: "Tests", summary: "Recorre cada flujo y busca bugs, con Playwright.", example: "Escribe el plan de pruebas de los flujos del recon.", clone: "Prueba cada flujo del clon de {app} con Playwright y anota los bugs." },
  { id: "replica-diff", title: "Comparar", summary: "Puntaje de paridad contra el original y lo que falta.", example: "¿Qué tan cerca está el clon?", clone: "Compara el clon con {app} y dime el puntaje de paridad y lo que falta." },
  { id: "replica-entrepreneur", title: "Emprendedor", summary: "Lee lo que odian sus usuarios en reseñas reales y lo convierte en mejoras.", example: "¿Qué odian los usuarios de Calendly?", clone: "Lee lo que odian los usuarios de {app} en reseñas reales y conviértelo en mejoras." },
  { id: "replica-brand", title: "Marca", summary: "Nombre, paleta, logo y voz propios; barre lo que quede del original.", example: "Ponle nombre y paleta propios.", clone: "Dale al clon de {app} nombre, paleta y voz propios, y barre lo que quede del original." },
  { id: "replica-launch", title: "Lanzamiento", summary: "Landing, precios y ficha de App Store.", example: "Escribe la landing y los precios.", clone: "Escribe la landing y los precios del clon de {app}." },
  { id: "replica-deploy", title: "Deploy", summary: "Lo publica en tu dominio, tras un control previo.", example: "Corre el preflight, sin publicar todavía.", clone: "Corre el preflight del clon de {app}, sin publicar todavía." },
];

// ~/bunker itself (docs, starting a clone) or one clone's folder, ~/bunker/<app>: both get the Bunker welcome.
export const isBunkerBase = (path: string | undefined) => Boolean(path?.endsWith(BUNKER_FOLDER));
export const isBunkerClone = (path: string | undefined) => Boolean(path && /\/bunker\/[^/]+\/?$/.test(path));
export const isBunkerPath = (path: string | undefined) => isBunkerBase(path) || isBunkerClone(path);
export const BUNKER_MANIFEST = "bunker.json";

// The chips under the composer in a Bunker session, instead of the generic ones (servers, git, tests).
export const BUNKER_QUICK_ACTIONS = [
  { label: "Explícame Replica", prompt: "Lee toda la documentación de docs/ (el README y cada SKILL.md) y explícame en corto qué hace cada etapa, en qué orden van y qué necesito para empezar." },
  { label: "¿En qué etapa voy?", prompt: "Revisa lo que hay en replica/ y dime qué etapas ya corrieron, qué dejaron y cuál sigue." },
  { label: "Probar con cal.com", prompt: "/replica-recon https://cal.com" },
  { label: "Clonar una app paso a paso", prompt: "Quiero clonar una app con Replica. Pregúntame cuál y llévame etapa por etapa, frenando al final de cada una." },
];

export const BUNKER_CLONE_KEY = "lens-bunker-clone";
export const cloneCommand = (step: BunkerStep, app: string) => `/${step.id} ${step.clone.replaceAll("{app}", app)}`;

// What each stage leaves in replica/ when it ran: a clone's steps count as done when their file is there.
export const BUNKER_STEP_OUTPUTS: Record<string, string> = {
  "replica-recon": "recon.md",
  "replica-architect": "architecture.md",
  "replica-design": "design",
  "replica-build": "build-log.md",
  "replica-backend": "backend.md",
  "replica-test": "bugs.md",
  "replica-diff": "parity.md",
  "replica-entrepreneur": "feedback.md",
  "replica-brand": "brand.md",
  "replica-launch": "launch",
  "replica-deploy": "deploy.md",
};
