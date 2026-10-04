import { execFile } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import type { Plugin } from "vite";

const KITS_ENDPOINT = "/__react-scan/kits";
const DATABASE_URL = process.env.LENS_DATABASE_URL ?? "postgres://lens:lens@127.0.0.1:5450/lens";
const CLAUDE_DIR = join(homedir(), ".claude");
const DESCRIPTION_MAX_CHARS = 220;
// The preview runs the very hook that briefs the sessions, so what it shows is what they get.
const PRESENCE_HOOK_PATH = fileURLToPath(
  new URL("../../tools/claude/agentation-presence.mjs", import.meta.url),
);
const PREVIEW_TIMEOUT_MS = 8000;
const BAD_REQUEST_STATUS = 400;
const NOT_FOUND_STATUS = 404;
const UNAVAILABLE_STATUS = 503;
const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const REQUEST_STATES = new Set(["enviado", "tomado", "trabajando", "listo", "pasado-al-codigo", "oculto", "respondido"]);

export type KitMode = "defecto" | "preguntar";

export interface LensKit {
  id: string;
  nombre: string;
  // The kind of request it serves by default: mockup, pedido, rendimiento, bug…
  tipo: string;
  skills: Array<string>;
  comandos: Array<string>;
  agente: string;
  iconos: string;
  prompt: string;
  // Reference screens from mobbin-clone-pro picked for this kit.
  pantallas: Array<KitScreen>;
  // The session looks up reference screens in mobbin-clone-pro on its own, for each request.
  pantallasAuto: boolean;
  orden: number;
}

export interface KitScreen {
  id: number;
  app: string;
  titulo: string;
  imagen: string;
  miniatura: string;
}

interface CatalogEntry {
  name: string;
  description: string;
  category?: string;
}

const DEFAULT_ICONS = "Iconsax (set `iconsax`, estilo `outline-rounded`)";

const SEED_KITS: Array<LensKit> = [
  {
    id: "mockup",
    nombre: "Mockup",
    tipo: "mockup",
    skills: ["frontend-design", "ui-design-system"],
    comandos: ["mockup"],
    agente: "",
    iconos: DEFAULT_ICONS,
    prompt: "",
    pantallas: [],
    pantallasAuto: true,
    orden: 0,
  },
  {
    id: "arreglo-ui",
    nombre: "Arreglo de UI",
    tipo: "pedido",
    skills: ["baseline-ui", "web-design-guidelines"],
    comandos: [],
    agente: "",
    iconos: DEFAULT_ICONS,
    prompt: "",
    pantallas: [],
    pantallasAuto: true,
    orden: 1,
  },
  {
    id: "rendimiento",
    nombre: "Rendimiento",
    tipo: "rendimiento",
    skills: ["vercel-react-best-practices", "fixing-motion-performance"],
    comandos: [],
    agente: "",
    iconos: "",
    prompt: "",
    pantallas: [],
    pantallasAuto: false,
    orden: 2,
  },
  {
    id: "bug",
    nombre: "Bug",
    tipo: "bug",
    skills: ["systematic-debugging", "verification-before-completion"],
    comandos: [],
    agente: "",
    iconos: "",
    prompt: "",
    pantallas: [],
    pantallasAuto: false,
    orden: 3,
  },
];

// First match wins, so the narrower categories go first.
const SKILL_CATEGORIES: Array<[category: string, pattern: RegExp]> = [
  ["Rendimiento", /performance|best-practices/],
  ["3D y juegos", /three|game/],
  [
    "Diseño y mockups",
    /design|ui|frontend|huashu|sleek|baseline|metadata|transition|empty|onetake|motion/,
  ],
  ["Calidad y tests", /test|debug|review|verification|accessibility/],
  ["Código", /react|vercel|expo|mobile|composition/],
  ["Claude Code", /plugin|hook|skill|agent|command|mcp|claude|migration/],
  [
    "Flujo de trabajo",
    /plan|ralph|worktree|branch|brainstorm|dispatch|juez|maestro|vault|graphify|superpowers/,
  ],
];

const OTHER_CATEGORY = "Otras";

const readCategoryRank = (category: string) => {
  const rank = SKILL_CATEGORIES.findIndex(([categoryName]) => categoryName === category);
  return rank === -1 ? SKILL_CATEGORIES.length : rank;
};

const readFrontmatter = (filePath: string) => {
  try {
    const frontmatter = /^---\n([\s\S]*?)\n---/.exec(readFileSync(filePath, "utf8"))?.[1] ?? "";
    const readField = (field: string) =>
      new RegExp(`^${field}:\\s*(.+)$`, "m")
        .exec(frontmatter)?.[1]
        ?.trim()
        .replace(/^["']|["']$/g, "") ?? "";
    return { name: readField("name"), description: readField("description") };
  } catch {
    return { name: "", description: "" };
  }
};

const shorten = (text: string) =>
  text.length > DESCRIPTION_MAX_CHARS ? `${text.slice(0, DESCRIPTION_MAX_CHARS - 1)}…` : text;

const listMarkdownEntries = (directory: string) =>
  existsSync(directory)
    ? readdirSync(directory)
        .filter((fileName) => fileName.endsWith(".md"))
        .map((fileName) => {
          const { name, description } = readFrontmatter(join(directory, fileName));
          return { name: name || fileName.replace(/\.md$/, ""), description: shorten(description) };
        })
    : [];

const readCatalog = () => {
  const skillsDir = join(CLAUDE_DIR, "skills");
  const skills: Array<CatalogEntry> = existsSync(skillsDir)
    ? readdirSync(skillsDir)
        .filter((skillName) => existsSync(join(skillsDir, skillName, "SKILL.md")))
        .map((skillName) => {
          // The folder name is what the Skill tool takes; some frontmatter names are display titles.
          const { description } = readFrontmatter(join(skillsDir, skillName, "SKILL.md"));
          return {
            name: skillName,
            description: shorten(description),
            category:
              SKILL_CATEGORIES.find(([, pattern]) => pattern.test(skillName))?.[0] ??
              OTHER_CATEGORY,
          };
        })
        .sort(
          (first, second) =>
            readCategoryRank(first.category) - readCategoryRank(second.category) ||
            first.name.localeCompare(second.name),
        )
    : [];
  return {
    skills,
    comandos: listMarkdownEntries(join(CLAUDE_DIR, "commands")),
    agentes: listMarkdownEntries(join(CLAUDE_DIR, "agents")),
  };
};

const runPresenceHook = (hookArguments: Array<string>) =>
  new Promise<string>((resolve, reject) =>
    execFile(
      process.execPath,
      hookArguments,
      { timeout: PREVIEW_TIMEOUT_MS },
      (error, stdout, stderr) =>
        error ? reject(new Error(stderr || error.message)) : resolve(stdout),
    ),
  );

const readBody = (request: IncomingMessage) =>
  new Promise<string>((resolve) => {
    let body = "";
    request.on("data", (chunk: Buffer) => {
      body += chunk.toString("utf8");
    });
    request.on("end", () => resolve(body));
  });

const sendJson = (response: ServerResponse, data: unknown, status = 200) => {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify(data));
};

const readScreens = (value: unknown): Array<KitScreen> =>
  Array.isArray(value)
    ? value
        .filter((screen) => typeof screen?.id === "number" && typeof screen?.imagen === "string")
        .map((screen) => ({
          id: screen.id,
          app: String(screen.app ?? ""),
          titulo: String(screen.titulo ?? ""),
          imagen: screen.imagen,
          miniatura: String(screen.miniatura ?? ""),
        }))
    : [];

// Interfaces carry no index signature, so the screens are re-spread into plain JSON objects for the driver.
const toScreensJson = (screens: Array<KitScreen>) =>
  screens.map((screen) => ({
    id: screen.id,
    app: screen.app,
    titulo: screen.titulo,
    imagen: screen.imagen,
    miniatura: screen.miniatura,
  }));

const toStringList = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

// Kits: which skills, commands, agent, icons and base prompt each kind of request travels with, kept in the
// lens's Postgres (packages/lens/docker-compose.yml). The presence hook reads them to brief the session.
export const lensKits = (): Plugin => ({
  name: "react-scan-lens-kits",
  apply: "serve",
  configureServer: (server) => {
    const sql = postgres(DATABASE_URL, { max: 3, idle_timeout: 30, onnotice: () => {} });
    let schemaReady: Promise<void> | null = null;

    const ensureSchema = () => {
      schemaReady ??= (async () => {
        await sql`create table if not exists kits (
          id text primary key,
          nombre text not null,
          tipo text not null default '',
          skills jsonb not null default '[]',
          comandos jsonb not null default '[]',
          agente text not null default '',
          iconos text not null default '',
          prompt text not null default '',
          orden integer not null default 0,
          actualizado timestamptz not null default now()
        )`;
        await sql`alter table kits add column if not exists pantallas jsonb not null default '[]'`;
        // Added later: on by default for the design kits, which is where references pay off.
        const [{ exists: hasAutoColumn }] = await sql<Array<{ exists: boolean }>>`
          select exists (select 1 from information_schema.columns
            where table_name = 'kits' and column_name = 'pantallas_auto') as exists`;
        if (!hasAutoColumn) {
          await sql`alter table kits add column pantallas_auto boolean not null default false`;
          await sql`update kits set pantallas_auto = true where tipo in ('mockup', 'pedido')`;
        }
        await sql`create table if not exists ajustes (clave text primary key, valor jsonb not null)`;
        // Every request (annotation) and mockup with its whole life: sent → taken → working → ready → passed to code
        // or hidden, with each step in its history. Written by the presence hook and the lens itself.
        await sql`create table if not exists pedidos (
          id text primary key,
          tipo text not null default '',
          estado text not null default 'enviado',
          agente text not null default '',
          pagina text not null default '',
          mockup_origen text not null default '',
          historial jsonb not null default '[]',
          creado timestamptz not null default now(),
          actualizado timestamptz not null default now()
        )`;
        // Skills added to every request that comes from one project (by page origin).
        await sql`create table if not exists proyecto_skills (
          origen text primary key,
          skills jsonb not null default '[]',
          actualizado timestamptz not null default now()
        )`;
        // Each agent (Claude session name) can have its own look in the companion island.
        await sql`create table if not exists avatares (
          agente text primary key,
          color text not null,
          actualizado timestamptz not null default now()
        )`;
        const [{ count }] = await sql<
          Array<{ count: number }>
        >`select count(*)::int as count from kits`;
        if (count === 0) {
          for (const kit of SEED_KITS) {
            const { pantallasAuto, ...seedKit } = kit;
            await sql`insert into kits ${sql({ ...seedKit, skills: sql.json(kit.skills), comandos: sql.json(kit.comandos), pantallas: sql.json(toScreensJson(kit.pantallas)), pantallas_auto: pantallasAuto })}`;
          }
        }
      })().catch((error: unknown) => {
        schemaReady = null;
        throw error;
      });
      return schemaReady;
    };

    const readKits = async () => {
      await ensureSchema();
      const kits = await sql<Array<LensKit>>`
        select id, nombre, tipo, skills, comandos, agente, iconos, prompt, pantallas, pantallas_auto as "pantallasAuto", orden from kits order by orden, nombre`;
      const [modeRow] = await sql<
        Array<{ valor: KitMode }>
      >`select valor from ajustes where clave = 'modo'`;
      return { kits, modo: modeRow?.valor ?? "defecto" };
    };

    server.middlewares.use(KITS_ENDPOINT, async (request, response) => {
      const [segment, action] = (request.url ?? "/").split("?")[0].split("/").filter(Boolean);
      try {
        if (request.method === "GET" && segment === "catalogo")
          return sendJson(response, readCatalog());
        if (request.method === "GET" && !segment) return sendJson(response, await readKits());

        if (segment === "avatares") {
          await ensureSchema();
          if (request.method === "GET") {
            const avatars = await sql<
              Array<{ agente: string; color: string }>
            >`select agente, color from avatares`;
            return sendJson(response, {
              avatares: Object.fromEntries(avatars.map((avatar) => [avatar.agente, avatar.color])),
            });
          }
          const agentName = decodeURIComponent(action ?? "").trim();
          if (request.method === "PUT" && agentName) {
            const body = JSON.parse((await readBody(request)) || "{}") as { color?: string };
            if (!body.color || !HEX_COLOR_PATTERN.test(body.color)) {
              await sql`delete from avatares where agente = ${agentName}`;
              return sendJson(response, { ok: true });
            }
            await sql`insert into avatares (agente, color) values (${agentName}, ${body.color})
              on conflict (agente) do update set color = excluded.color, actualizado = now()`;
            return sendJson(response, { ok: true });
          }
          return sendJson(response, { error: "Falta el agente" }, BAD_REQUEST_STATUS);
        }

        // The exact prompt a real annotation would carry, before sending it.
        if (request.method === "GET" && segment === "pedido" && action) {
          const searchParams = new URL(request.url ?? "/", "http://localhost").searchParams;
          const previewArguments = [
            PRESENCE_HOOK_PATH,
            "vista-pedido",
            action,
            ...(searchParams.get("kit") ? ["--kit", String(searchParams.get("kit"))] : []),
            ...(searchParams.get("destino")
              ? ["--destino", String(searchParams.get("destino"))]
              : []),
          ];
          return sendJson(response, { vista: await runPresenceHook(previewArguments) });
        }

        if (request.method === "GET" && segment && action === "vista") {
          const preview = await new Promise<string>((resolve, reject) =>
            execFile(
              process.execPath,
              [PRESENCE_HOOK_PATH, "vista-kit", segment],
              { timeout: PREVIEW_TIMEOUT_MS },
              (error, stdout, stderr) =>
                error ? reject(new Error(stderr || error.message)) : resolve(stdout),
            ),
          );
          return sendJson(response, { vista: preview });
        }

        // Request states: the list (newest first) and one step for one request.
        if (request.method === "GET" && segment === "pedidos" && !action) {
          await ensureSchema();
          const rows = await sql`select id, tipo, estado, agente, pagina, mockup_origen as "mockupOrigen", historial, creado, actualizado
            from pedidos order by actualizado desc limit 200`;
          return sendJson(response, { pedidos: rows });
        }
        if (request.method === "PUT" && segment === "pedidos" && action) {
          const body = JSON.parse((await readBody(request)) || "{}") as Record<string, unknown>;
          const state = String(body.estado ?? "").trim();
          if (!REQUEST_STATES.has(state)) return sendJson(response, { error: "Estado inválido" }, BAD_REQUEST_STATUS);
          await ensureSchema();
          const step = sql.json([{ estado: state, en: new Date().toISOString(), ...(body.nota ? { nota: String(body.nota).slice(0, 300) } : {}) }]);
          await sql`insert into pedidos (id, tipo, estado, agente, pagina, mockup_origen, historial)
            values (${action}, ${String(body.tipo ?? "")}, ${state}, ${String(body.agente ?? "")}, ${String(body.pagina ?? "")}, ${String(body.mockupOrigen ?? "")}, ${step})
            on conflict (id) do update set estado = excluded.estado,
              tipo = case when excluded.tipo <> '' then excluded.tipo else pedidos.tipo end,
              agente = case when excluded.agente <> '' then excluded.agente else pedidos.agente end,
              pagina = case when excluded.pagina <> '' then excluded.pagina else pedidos.pagina end,
              mockup_origen = case when excluded.mockup_origen <> '' then excluded.mockup_origen else pedidos.mockup_origen end,
              historial = pedidos.historial || excluded.historial, actualizado = now()`;
          return sendJson(response, { ok: true });
        }

        // Project skills, by page origin.
        if (segment === "proyecto") {
          const origin = new URL(request.url ?? "/", "http://localhost").searchParams.get("origen") ?? "";
          if (!origin) return sendJson(response, { error: "Falta el origen" }, BAD_REQUEST_STATUS);
          await ensureSchema();
          if (request.method === "GET") {
            const [row] = await sql<Array<{ skills: Array<string> }>>`select skills from proyecto_skills where origen = ${origin}`;
            return sendJson(response, { origen: origin, skills: row?.skills ?? [] });
          }
          if (request.method === "PUT") {
            const body = JSON.parse((await readBody(request)) || "{}") as { skills?: unknown };
            const skills = toStringList(body.skills);
            await sql`insert into proyecto_skills (origen, skills) values (${origin}, ${sql.json(skills)})
              on conflict (origen) do update set skills = excluded.skills, actualizado = now()`;
            return sendJson(response, { ok: true });
          }
        }

        if (request.method === "PUT" && segment === "ajustes") {
          const body = JSON.parse((await readBody(request)) || "{}") as { modo?: string };
          if (body.modo !== "defecto" && body.modo !== "preguntar") {
            return sendJson(response, { error: "Modo inválido" }, BAD_REQUEST_STATUS);
          }
          await ensureSchema();
          await sql`insert into ajustes (clave, valor) values ('modo', ${sql.json(body.modo)})
            on conflict (clave) do update set valor = excluded.valor`;
          return sendJson(response, { ok: true });
        }

        if (request.method === "PUT" && segment) {
          const body = JSON.parse((await readBody(request)) || "{}") as Partial<LensKit>;
          if (!body.nombre?.trim())
            return sendJson(response, { error: "Falta el nombre" }, BAD_REQUEST_STATUS);
          await ensureSchema();
          const kit = {
            id: segment,
            nombre: body.nombre.trim(),
            tipo: String(body.tipo ?? ""),
            skills: sql.json(toStringList(body.skills)),
            comandos: sql.json(toStringList(body.comandos)),
            agente: String(body.agente ?? ""),
            iconos: String(body.iconos ?? ""),
            prompt: String(body.prompt ?? ""),
            pantallas: sql.json(toScreensJson(readScreens(body.pantallas))),
            pantallas_auto: Boolean(body.pantallasAuto),
            orden: Number(body.orden ?? 0),
          };
          await sql`insert into kits ${sql(kit)}
            on conflict (id) do update set nombre = excluded.nombre, tipo = excluded.tipo, skills = excluded.skills,
              comandos = excluded.comandos, agente = excluded.agente, iconos = excluded.iconos,
              prompt = excluded.prompt, pantallas = excluded.pantallas, pantallas_auto = excluded.pantallas_auto, orden = excluded.orden, actualizado = now()`;
          return sendJson(response, { ok: true });
        }

        if (request.method === "DELETE" && segment) {
          await ensureSchema();
          await sql`delete from kits where id = ${segment}`;
          return sendJson(response, { ok: true });
        }

        return sendJson(response, { error: "No existe" }, NOT_FOUND_STATUS);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return sendJson(
          response,
          {
            error: `La base de los kits no responde (docker compose up -d en packages/lens): ${message}`,
          },
          UNAVAILABLE_STATUS,
        );
      }
    });
  },
});
