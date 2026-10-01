import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Plugin } from "vite";
import { buildGalleryInstructions } from "./component-gallery";
import { buildIconInstructions } from "./icon-library";

interface AgentationAnnotation {
  id: string;
  url?: string;
  comment?: string;
  element?: string;
  elementPath?: string;
  attributes?: Record<string, string>;
}

type MockupMode = "rediseno" | "variantes" | "estados" | "tamanos";

interface MockupRecord {
  id: string;
  pedido: string;
  modo: string;
  elemento: string;
  ruta: string;
  referencia?: string;
  pagina?: string;
  creado: string;
  estado: "generando" | "listo" | "error";
  error?: string;
  duracionMs?: number;
  generadoPor?: string;
  modelo?: string;
}

export const MOCKUP_GENERATOR_PATH = "/__react-scan/mockup";
export const MOCKUP_FILES_PATH = "/__react-scan/mockups";
export const LOCAL_GENERATOR_NAME = "claude -p";

const AGENTATION_ENDPOINT = process.env.AGENTATION_ENDPOINT ?? "http://localhost:4747";
const MOCKUP_FILES_DIR = join(homedir(), ".cache", "agentation", "mockups");
const DEFAULT_CLAUDE_MODEL = "claude-opus-5";
const MODEL_NAME_PATTERN = /^[a-z0-9.-]+$/;
const CLAUDE_TIMEOUT_MS = 10 * 60 * 1000;
const COMPONENT_HTML_MAX_CHARS = 8_000;
const CONTEXT_MAX_CHARS = 8_000;
const MOCKUP_FILE_NAME = "mockup.html";
const DESIGN_PROMPT_FILE = join(homedir(), ".config", "agentation", "mockup-prompt.md");
const SKILLS_DIR = join(homedir(), ".claude", "skills");
const SKILL_NAME_PATTERN = /^[a-z0-9-]+$/;
const SKILLS_MAX_CHARS = 20_000;
const TOKENS_MAX_CHARS = 6_000;
const RECORD_FILE_NAME = "meta.json";
const ORIGINAL_FILE_NAME = "componente.html";
const MODE_LABELS: Record<string, string> = {
  rediseno: "Rediseño",
  variantes: "3 variantes",
  estados: "Estados",
  tamanos: "Tamaños",
};
const ANNOTATION_ID_PATTERN = /^[a-z0-9-]+$/;

const MOBBIN_MCP_CONFIG = JSON.stringify({
  mcpServers: {
    "mobbin-clone": {
      type: "stdio",
      command: "pnpm",
      args: ["--dir", join(homedir(), "root", "personal", "mobbin-clone-pro"), "mcp"],
    },
  },
});

const ALLOWED_TOOLS = [
  "Read",
  "mcp__mobbin-clone__search_screens",
  "mcp__mobbin-clone__get_screen",
  "mcp__mobbin-clone__reference_pack",
  "mcp__mobbin-clone__search_icons",
  "mcp__mobbin-clone__get_icon",
];

const MODE_INSTRUCTIONS: Record<MockupMode, string> = {
  rediseno: "Una sola propuesta de rediseño del componente, bien resuelta.",
  variantes:
    "Tres variantes con direcciones visuales distintas, lado a lado, numeradas «Variante 1», «Variante 2» y «Variante 3».",
  estados:
    "El componente en sus estados, lado a lado y rotulados: vacío, cargando, error, lleno y con texto largo. Cada vacío con la forma de su pantalla, no un vacío genérico.",
  tamanos: "El mismo componente a 390, 768 y 1280 px de ancho, lado a lado y rotulados.",
};

const BASE_SYSTEM_PROMPT = [
  "Eres diseñador de producto y armas mockups de componentes de una app React real.",
  "Recibes el componente tal como está hoy: su HTML, su CSS aplicado, su contexto de React y una captura.",
  "El mockup debe ser fiel a la app: mismos textos y datos reales, mismas tipografías y paleta del proyecto, salvo que el pedido diga otra cosa.",
  "Si hay una referencia de Mobbin, búscala con las herramientas de mobbin-clone y úsala como inspiración, sin copiarla.",
  "Responde ÚNICAMENTE con un documento HTML completo y autocontenido, de <!doctype html> a </html>: CSS en un <style>, sin JavaScript, sin imágenes externas (usa bloques o SVG inline). Solo se permite un <link> a Google Fonts.",
  "Arriba del mockup pon un título corto con el nombre del componente y el tipo de mockup. Textos en español neutro.",
].join("\n");

const stripFrontmatter = (markdown: string) => markdown.replace(/^---\n[\s\S]*?\n---\n/, "").trim();

const readSkill = (skillName: string) => {
  try {
    return `## Skill: ${skillName}\n\n${stripFrontmatter(readFileSync(join(SKILLS_DIR, skillName, "SKILL.md"), "utf8"))}`;
  } catch {
    return null;
  }
};

const readDesignPrompt = () => {
  try {
    return readFileSync(DESIGN_PROMPT_FILE, "utf8");
  } catch {
    return "";
  }
};

const readConfiguredModel = (designPrompt: string) => {
  const configuredModel = /^modelo:\s*(\S+)\s*$/m.exec(designPrompt)?.[1];
  return configuredModel && MODEL_NAME_PATTERN.test(configuredModel)
    ? configuredModel
    : DEFAULT_CLAUDE_MODEL;
};

const buildSystemPrompt = (designPrompt: string) => {
  const iconInstructions = buildIconInstructions();
  if (!designPrompt) return [BASE_SYSTEM_PROMPT, iconInstructions].filter(Boolean).join("\n\n");
  const skillsLine = /^skills:\s*(.*)$/m.exec(designPrompt);
  const skillNames = (skillsLine?.[1] ?? "")
    .split(",")
    .map((skillName) => skillName.trim())
    .filter((skillName) => SKILL_NAME_PATTERN.test(skillName));
  const skillTexts = skillNames
    .map(readSkill)
    .filter((skillText): skillText is string => Boolean(skillText));
  return [
    BASE_SYSTEM_PROMPT,
    `# Reglas de diseño del usuario (mandan sobre todo lo demás)\n\n${designPrompt.replace(/^(skills|modelo):.*$/gm, "").trim()}`,
    iconInstructions,
    skillTexts.length &&
      `# Skills de diseño de referencia\n\nÚsalas como criterio de calidad, siempre por debajo de las reglas del usuario y del formato de salida pedido.\n\n${truncate(skillTexts.join("\n\n"), SKILLS_MAX_CHARS)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
};

const truncate = (text: string | undefined, maxChars: number) =>
  text && text.length > maxChars ? `${text.slice(0, maxChars)}\n…(recortado)` : (text ?? "");

const requestAgentation = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const response = await fetch(`${AGENTATION_ENDPOINT}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
  if (!response.ok) throw new Error(`Agentation respondió ${response.status}`);
  return response.json() as Promise<T>;
};

const patchAttributes = async (
  annotationId: string,
  changes: Record<string, string | undefined>,
  status?: string,
) => {
  const freshAnnotation = await requestAgentation<AgentationAnnotation>(
    `/annotations/${annotationId}`,
  );
  const mergedAttributes = Object.fromEntries(
    Object.entries({ ...freshAnnotation.attributes, ...changes }).filter(
      ([, value]) => value !== undefined,
    ),
  );
  await requestAgentation(`/annotations/${annotationId}`, {
    method: "PATCH",
    body: JSON.stringify({ attributes: mergedAttributes, ...(status && { status }) }),
  });
};

const extractBodyHtml = (componentHtml: string) => {
  const bodyMatch = /<body[^>]*>([\s\S]*)<\/body>/i.exec(componentHtml);
  return bodyMatch ? bodyMatch[1].trim() : componentHtml;
};

const saveCapture = (annotationDir: string, captureDataUrl: string | undefined) => {
  const captureMatch = /^data:image\/(\w+);base64,(.+)$/s.exec(captureDataUrl ?? "");
  if (!captureMatch) return null;
  const captureFileName = `captura.${captureMatch[1]}`;
  writeFileSync(join(annotationDir, captureFileName), Buffer.from(captureMatch[2], "base64"));
  return captureFileName;
};

const buildPrompt = (annotation: AgentationAnnotation, captureFileName: string | null) => {
  const attributes = annotation.attributes ?? {};
  const mockupMode = (attributes.modoMockup ?? "variantes") as MockupMode;
  return [
    `Pedido: ${annotation.comment ?? ""}`,
    `Qué armar: ${MODE_INSTRUCTIONS[mockupMode] ?? MODE_INSTRUCTIONS.variantes}`,
    attributes.referenciaMobbin &&
      `Referencia de Mobbin a buscar: "${attributes.referenciaMobbin}"`,
    attributes.referenciasDiseno,
    attributes.mockupAnterior &&
      `Es una nueva versión: parte del mockup anterior (léelo con Read: ${attributes.mockupAnterior}). Aplica solo lo que pide el pedido y conserva el resto.`,
    `Componente: ${annotation.element ?? ""} (${annotation.elementPath ?? ""})`,
    captureFileName &&
      `Captura de cómo se ve hoy: lee el archivo ./${captureFileName} con Read antes de diseñar.`,
    `HTML actual del componente:\n${truncate(extractBodyHtml(attributes.htmlComponente ?? ""), COMPONENT_HTML_MAX_CHARS)}`,
    attributes.tokensDiseno &&
      `Tokens de diseño de la página (úsalos tal cual, con estos nombres de variable):\n${truncate(attributes.tokensDiseno, TOKENS_MAX_CHARS)}`,
    attributes["react-scan"] &&
      `Contexto de react-scan (componentes, props y CSS aplicado):\n${truncate(attributes["react-scan"], CONTEXT_MAX_CHARS)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
};

const runClaude = (prompt: string, workingDirectory: string, systemPrompt: string, model: string) =>
  new Promise<string>((resolve, reject) => {
    const claudeProcess = spawn(
      "claude",
      [
        "-p",
        "--model",
        model,
        "--tools",
        "Read",
        "--allowedTools",
        ...ALLOWED_TOOLS,
        "--mcp-config",
        MOBBIN_MCP_CONFIG,
        "--strict-mcp-config",
        "--setting-sources",
        "",
        "--no-session-persistence",
        "--system-prompt",
        systemPrompt,
      ],
      { cwd: workingDirectory, stdio: ["pipe", "pipe", "pipe"], timeout: CLAUDE_TIMEOUT_MS },
    );
    let standardOutput = "";
    let standardError = "";
    claudeProcess.stdout.on("data", (chunk) => {
      standardOutput += chunk;
    });
    claudeProcess.stderr.on("data", (chunk) => {
      standardError += chunk;
    });
    claudeProcess.on("error", reject);
    claudeProcess.on("close", (exitCode) => {
      if (exitCode === 0 && standardOutput.trim()) return resolve(standardOutput);
      reject(
        new Error(
          standardError.trim().split("\n").at(-1) || `claude terminó con código ${exitCode}`,
        ),
      );
    });
    claudeProcess.stdin.end(prompt);
  });

const extractMockupHtml = (claudeOutput: string) => {
  const documentMatch = /<!doctype html[\s\S]*<\/html>/i.exec(claudeOutput);
  if (!documentMatch) throw new Error("Claude no devolvió un documento HTML");
  return documentMatch[0];
};

const writeRecord = (annotationDir: string, record: MockupRecord) =>
  writeFileSync(join(annotationDir, RECORD_FILE_NAME), `${JSON.stringify(record, null, 2)}\n`);

const readRecord = (annotationId: string): MockupRecord | null => {
  const annotationDir = join(MOCKUP_FILES_DIR, annotationId);
  try {
    return JSON.parse(readFileSync(join(annotationDir, RECORD_FILE_NAME), "utf8")) as MockupRecord;
  } catch {
    if (!existsSync(join(annotationDir, MOCKUP_FILE_NAME))) return null;
    return {
      id: annotationId,
      pedido: "(mockup sin datos guardados)",
      modo: "",
      elemento: "",
      ruta: "",
      creado: statSync(join(annotationDir, MOCKUP_FILE_NAME)).mtime.toISOString(),
      estado: "listo",
    };
  }
};

const generateMockup = async (annotationId: string, origin: string) => {
  await patchAttributes(annotationId, {
    tomadoPor: LOCAL_GENERATOR_NAME,
    estado: "trabajando",
    actividad: "Generando el mockup con claude -p",
    actividadEn: new Date().toISOString(),
    errorMockup: undefined,
  });
  const startedAt = Date.now();
  let record: MockupRecord | null = null;
  try {
    const annotation = await requestAgentation<AgentationAnnotation>(
      `/annotations/${annotationId}`,
    );
    const annotationDir = join(MOCKUP_FILES_DIR, annotationId);
    mkdirSync(annotationDir, { recursive: true });
    const designPrompt = readDesignPrompt();
    const claudeModel = readConfiguredModel(designPrompt);
    record = {
      id: annotationId,
      pedido: annotation.comment ?? "",
      modo: annotation.attributes?.modoMockup ?? "variantes",
      elemento: annotation.element ?? "",
      ruta: annotation.elementPath ?? "",
      referencia: annotation.attributes?.referenciaMobbin,
      pagina: annotation.url,
      creado: new Date().toISOString(),
      estado: "generando",
      generadoPor: LOCAL_GENERATOR_NAME,
      modelo: claudeModel,
    };
    writeRecord(annotationDir, record);
    if (annotation.attributes?.htmlComponente) {
      writeFileSync(join(annotationDir, ORIGINAL_FILE_NAME), annotation.attributes.htmlComponente);
    }
    const captureFileName = saveCapture(annotationDir, annotation.attributes?.capturaAntes);
    const mockupHtml = extractMockupHtml(
      await runClaude(
        buildPrompt(annotation, captureFileName),
        annotationDir,
        [buildSystemPrompt(designPrompt), buildGalleryInstructions(annotation.url)]
          .filter(Boolean)
          .join("\n\n"),
        claudeModel,
      ),
    );
    const mockupPath = join(annotationDir, MOCKUP_FILE_NAME);
    writeFileSync(mockupPath, mockupHtml);
    writeRecord(annotationDir, { ...record, estado: "listo", duracionMs: Date.now() - startedAt });
    await patchAttributes(
      annotationId,
      {
        estado: undefined,
        enlaceMockup: `${origin}${MOCKUP_FILES_PATH}/${annotationId}`,
        archivoMockup: mockupPath,
        resumen: `Mockup generado con claude -p (${claudeModel}).`,
      },
      "resolved",
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (record) {
      writeRecord(join(MOCKUP_FILES_DIR, annotationId), {
        ...record,
        estado: "error",
        error: errorMessage,
        duracionMs: Date.now() - startedAt,
      });
    }
    await patchAttributes(annotationId, { estado: undefined, errorMockup: errorMessage }).catch(
      () => {},
    );
  }
};

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

const listRecords = () => {
  if (!existsSync(MOCKUP_FILES_DIR)) return [];
  return readdirSync(MOCKUP_FILES_DIR)
    .filter((entryName) => ANNOTATION_ID_PATTERN.test(entryName))
    .map(readRecord)
    .filter((record): record is MockupRecord => Boolean(record))
    .sort((first, second) => second.creado.localeCompare(first.creado));
};

const STATUS_LABELS: Record<MockupRecord["estado"], string> = {
  generando: "Generando…",
  listo: "Listo",
  error: "Error",
};

const renderRecordCard = (record: MockupRecord) => {
  const createdAt = new Date(record.creado).toLocaleString("es", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const hasMockup = record.estado === "listo";
  return `<article class="card">
  <div class="thumb">${
    hasMockup
      ? `<iframe src="${MOCKUP_FILES_PATH}/${record.id}" loading="lazy" tabindex="-1" title="Vista de ${escapeHtml(record.elemento || record.id)}"></iframe>`
      : `<span class="empty">${STATUS_LABELS[record.estado]}</span>`
  }</div>
  <div class="body">
    <div class="meta"><span class="pill ${record.estado}">${STATUS_LABELS[record.estado]}</span><span>${escapeHtml(MODE_LABELS[record.modo] ?? record.modo)}</span>${record.generadoPor ? `<span>· ${escapeHtml(record.generadoPor)}${record.modelo ? ` (${escapeHtml(record.modelo)})` : ""}</span>` : ""}<time>${escapeHtml(createdAt)}</time></div>
    <p class="request">${escapeHtml(record.pedido)}</p>
    <p class="element">${escapeHtml(record.elemento)}${record.referencia ? ` · ref: ${escapeHtml(record.referencia)}` : ""}</p>
    ${record.error ? `<p class="error">${escapeHtml(record.error)}</p>` : ""}
    <div class="actions">
      ${hasMockup ? `<a class="primary" href="${MOCKUP_FILES_PATH}/${record.id}" target="_blank" rel="noopener">Abrir mockup</a>` : ""}
      <a href="${MOCKUP_FILES_PATH}/${record.id}/original" target="_blank" rel="noopener">Ver original</a>
      ${record.pagina ? `<a href="${escapeHtml(record.pagina)}" target="_blank" rel="noopener">Página</a>` : ""}
    </div>
  </div>
</article>`;
};

const NO_SESSION_LABEL = "Sin sesión";

const readSessionName = (record: MockupRecord) => record.generadoPor || NO_SESSION_LABEL;

const buildGalleryUrl = (sessionName: string | null) =>
  sessionName
    ? `${MOCKUP_FILES_PATH}?sesion=${encodeURIComponent(sessionName)}`
    : MOCKUP_FILES_PATH;

const renderSessionFilters = (allRecords: Array<MockupRecord>, activeSession: string | null) => {
  const recordCountBySession = new Map<string, number>();
  for (const record of allRecords) {
    const sessionName = readSessionName(record);
    recordCountBySession.set(sessionName, (recordCountBySession.get(sessionName) ?? 0) + 1);
  }
  const filterLinks = [
    { label: "Todas", sessionName: null, count: allRecords.length },
    ...Array.from(recordCountBySession, ([sessionName, count]) => ({
      label: sessionName,
      sessionName,
      count,
    })).sort(
      (first, second) => second.count - first.count || first.label.localeCompare(second.label),
    ),
  ];
  return `<nav class="filters" aria-label="Filtrar por sesión">${filterLinks
    .map(
      (filterLink) =>
        `<a href="${buildGalleryUrl(filterLink.sessionName)}"${filterLink.sessionName === activeSession ? ' aria-current="page"' : ""}>${escapeHtml(filterLink.label)} <span>${filterLink.count}</span></a>`,
    )
    .join("")}</nav>`;
};

const renderGallery = (activeSession: string | null) => {
  const allRecords = listRecords();
  const records = activeSession
    ? allRecords.filter((record) => readSessionName(record) === activeSession)
    : allRecords;
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Historial de mockups</title>
<style>
:root{--bg:#0a0a0a;--card:#121212;--border:#222;--text:#f2f2f2;--muted:#8a8a8a;--accent:#8e61e3;--accent-soft:#cdb8ff;--ok:#7ee2b8;--warn:#f5b544;--bad:#f87171}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:14px/1.5 ui-sans-serif,system-ui,sans-serif}
main{max-width:1280px;margin:0 auto;padding:40px 16px}
h1{margin:0 0 4px;font-size:24px}
.lead{margin:0 0 28px;color:var(--muted)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}
.card{display:flex;flex-direction:column;background:var(--card);border:1px solid var(--border);border-radius:12px;overflow:hidden}
.thumb{position:relative;height:200px;background:#fff;overflow:hidden;border-bottom:1px solid var(--border)}
.thumb iframe{position:absolute;top:0;left:0;width:400%;height:400%;border:0;transform:scale(.25);transform-origin:0 0;pointer-events:none}
.empty{display:flex;align-items:center;justify-content:center;height:100%;background:#161616;color:var(--muted)}
.body{display:flex;flex-direction:column;gap:6px;padding:12px 14px 14px}
.meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;color:var(--muted)}
.meta time{margin-left:auto}
.pill{padding:1px 8px;border-radius:999px;font-weight:600}
.pill.listo{background:rgba(126,226,184,.12);color:var(--ok)}
.pill.generando{background:rgba(245,181,68,.12);color:var(--warn)}
.pill.error{background:rgba(248,113,113,.12);color:var(--bad)}
.request{margin:0;font-weight:600}
.element{margin:0;font-size:12px;color:var(--muted);word-break:break-word}
.error{margin:0;font-size:12px;color:var(--bad)}
.actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.actions a{padding:6px 10px;border:1px solid var(--border);border-radius:8px;color:var(--text);text-decoration:none;font-size:13px}
.actions a:hover{border-color:#3a3a3a}
.actions a.primary{background:var(--accent);border-color:var(--accent);color:#fff}
.filters{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 24px}
.filters a{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 12px;border:1px solid var(--border);border-radius:999px;color:var(--muted);text-decoration:none;font-size:13px}
.filters a:hover{color:var(--text);border-color:#3a3a3a}
.filters a[aria-current="page"]{background:rgba(142,97,227,.18);border-color:rgba(142,97,227,.5);color:var(--accent-soft)}
.filters a span{font-size:11px;opacity:.75}
.none{padding:48px;border:1px dashed var(--border);border-radius:12px;text-align:center;color:var(--muted)}
</style>
</head>
<body>
<main>
<h1>Historial de mockups</h1>
<p class="lead">${records.length} mockup${records.length === 1 ? "" : "s"}${activeSession ? ` de ${escapeHtml(activeSession)}` : ", con claude -p o desde una sesión de Claude"}. Los más nuevos primero.</p>
${allRecords.length ? renderSessionFilters(allRecords, activeSession) : ""}
${records.length ? `<div class="grid">${records.map(renderRecordCard).join("\n")}</div>` : `<div class="none">${activeSession ? `Todavía no hay mockups de ${escapeHtml(activeSession)}.` : "Todavía no hay mockups. Pídelos con el chip Mockup del popup de Agentation o con el botón de imágenes del editor visual."}</div>`}
</main>
</body>
</html>`;
};

const readJsonBody = async (request: IncomingMessage) => {
  let rawBody = "";
  for await (const chunk of request) rawBody += chunk;
  return JSON.parse(rawBody) as { annotationId?: string };
};

const sendJson = (response: ServerResponse, statusCode: number, payload: unknown) => {
  response.statusCode = statusCode;
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify(payload));
};

const readOrigin = (request: IncomingMessage) => `http://${request.headers.host ?? "localhost"}`;

export const mockupGenerator = (): Plugin => ({
  name: "react-scan-mockup-generator",
  apply: "serve",
  configureServer: (server) => {
    server.middlewares.use(MOCKUP_GENERATOR_PATH, async (request, response) => {
      if (request.method !== "POST") return sendJson(response, 405, { error: "Solo POST" });
      let annotationId: string | undefined;
      try {
        annotationId = (await readJsonBody(request)).annotationId;
      } catch {
        return sendJson(response, 400, { error: "JSON inválido" });
      }
      if (!annotationId || !ANNOTATION_ID_PATTERN.test(annotationId)) {
        return sendJson(response, 400, { error: "Falta un annotationId válido" });
      }
      void generateMockup(annotationId, readOrigin(request));
      sendJson(response, 202, { started: true });
    });

    // Sessions sometimes link only the first half of the id ("mupx57e0" for "mupx57e0-bxgdmm"): a unique prefix still opens it.
    const resolveMockupFolder = (annotationId: string) => {
      if (existsSync(join(MOCKUP_FILES_DIR, annotationId))) return annotationId;
      const candidates = readdirSync(MOCKUP_FILES_DIR).filter((folder) =>
        folder.startsWith(`${annotationId}-`),
      );
      return candidates.length === 1 ? candidates[0] : annotationId;
    };

    server.middlewares.use(MOCKUP_FILES_PATH, (request, response) => {
      const activeSession = new URL(request.url ?? "", "http://localhost").searchParams.get(
        "sesion",
      );
      const [annotationId = "", subPage] = (request.url ?? "")
        .split(/[?#]/)[0]
        .split("/")
        .filter(Boolean);
      if (!annotationId) {
        response.setHeader("Content-Type", "text/html; charset=utf-8");
        return response.end(renderGallery(activeSession));
      }
      if (!ANNOTATION_ID_PATTERN.test(annotationId)) {
        response.statusCode = 404;
        return response.end("Mockup no encontrado");
      }
      const requestedFile = subPage === "original" ? ORIGINAL_FILE_NAME : MOCKUP_FILE_NAME;
      try {
        const mockupHtml = readFileSync(
          join(MOCKUP_FILES_DIR, resolveMockupFolder(annotationId), requestedFile),
          "utf8",
        );
        response.setHeader("Content-Type", "text/html; charset=utf-8");
        response.end(mockupHtml);
      } catch {
        response.statusCode = 404;
        response.end("Mockup no encontrado");
      }
    });
  },
});
