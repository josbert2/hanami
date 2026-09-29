import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { Plugin } from "vite";
import { callTool, withMobbinMcp } from "./mobbin-mcp";

export interface IconSet {
  set: string;
  name: string;
  icons: number;
  styles: Array<string>;
  default_style: string;
  description?: string;
  license?: string;
}

export interface IconChoice {
  set: string;
  estilo: string;
  nombre: string;
}

interface DesignConfig {
  iconos?: IconChoice;
}

interface IconSample {
  name: string;
  svg: string;
}

export const ICON_LIBRARY_PATH = "/__react-scan/iconos";
export const DESIGN_CONFIG_FILE = join(homedir(), ".config", "agentation", "diseno.json");

const SAMPLE_QUERIES = ["home", "search", "user", "setting", "notification", "calendar", "trash", "message"];
const SLUG_PATTERN = /^[a-z0-9-]+$/;

let iconSetsCache: Array<IconSet> | null = null;
const samplesCache = new Map<string, Array<IconSample>>();

export const readDesignConfig = (): DesignConfig => {
  try {
    return JSON.parse(readFileSync(DESIGN_CONFIG_FILE, "utf8"));
  } catch {
    return {};
  }
};

const writeDesignConfig = (designConfig: DesignConfig) => {
  mkdirSync(dirname(DESIGN_CONFIG_FILE), { recursive: true });
  writeFileSync(DESIGN_CONFIG_FILE, `${JSON.stringify(designConfig, null, 2)}\n`);
};

// Prompt text shared by the mockup generator: which library to draw icons from and how to fetch them.
export const buildIconInstructions = () => {
  const iconChoice = readDesignConfig().iconos;
  if (!iconChoice) return "";
  return [
    `# Iconos`,
    `Todos los iconos salen de ${iconChoice.nombre} (set \`${iconChoice.set}\`), estilo \`${iconChoice.estilo}\`. No uses emojis, ni otra librería, ni iconos dibujados a mano.`,
    `Búscalos con mcp__mobbin-clone__search_icons (set: "${iconChoice.set}", style: "${iconChoice.estilo}") y pega el SVG que devuelve mcp__mobbin-clone__get_icon, con stroke/fill en currentColor para que tome el color del texto.`,
  ].join("\n");
};

const readIconSets = async () => {
  iconSetsCache ??= await withMobbinMcp((request) => callTool(request, "list_icon_sets", {}));
  return iconSetsCache ?? [];
};

const readSvg = (iconResult: unknown) => {
  if (typeof iconResult === "string") return /<svg[\s\S]*<\/svg>/.exec(iconResult)?.[0] ?? "";
  const iconRecord = iconResult as { svg?: string };
  return iconRecord?.svg ?? "";
};

const readSamples = async (setSlug: string, styleSlug: string) => {
  const cacheKey = `${setSlug}/${styleSlug}`;
  const cachedSamples = samplesCache.get(cacheKey);
  if (cachedSamples) return cachedSamples;
  const samples = await withMobbinMcp(async (request) => {
    const foundSamples: Array<IconSample> = [];
    for (const query of SAMPLE_QUERIES) {
      const searchResult = await callTool(request, "search_icons", {
        query,
        set: setSlug,
        style: styleSlug,
        limit: 1,
      });
      const firstIcon = (Array.isArray(searchResult) ? searchResult : searchResult?.results ?? searchResult?.icons ?? [])[0];
      const iconName = firstIcon?.name ?? firstIcon?.slug;
      if (!iconName) continue;
      const svg = readSvg(await callTool(request, "get_icon", { name: iconName, set: setSlug, style: styleSlug }));
      if (svg) foundSamples.push({ name: iconName, svg });
    }
    return foundSamples;
  });
  samplesCache.set(cacheKey, samples);
  return samples;
};

const sendJson = (response: ServerResponse, statusCode: number, body: unknown) => {
  response.statusCode = statusCode;
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify(body));
};

const readBody = (request: IncomingMessage) =>
  new Promise<string>((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });

const handleRequest = async (request: IncomingMessage, response: ServerResponse) => {
  const requestUrl = new URL(request.url ?? "/", "http://localhost");
  if (requestUrl.pathname === ICON_LIBRARY_PATH && request.method === "GET") {
    sendJson(response, 200, { sets: await readIconSets(), elegido: readDesignConfig().iconos ?? null });
    return;
  }
  if (requestUrl.pathname === ICON_LIBRARY_PATH && request.method === "POST") {
    const { set: setSlug, estilo } = JSON.parse((await readBody(request)) || "{}");
    const designConfig = readDesignConfig();
    if (!setSlug) {
      delete designConfig.iconos;
      writeDesignConfig(designConfig);
      sendJson(response, 200, { elegido: null });
      return;
    }
    const iconSet = (await readIconSets()).find((candidate) => candidate.set === setSlug);
    if (!iconSet || (estilo && !iconSet.styles.includes(estilo))) {
      sendJson(response, 400, { error: "Librería o estilo desconocido" });
      return;
    }
    designConfig.iconos = { set: iconSet.set, estilo: estilo || iconSet.default_style, nombre: iconSet.name };
    writeDesignConfig(designConfig);
    sendJson(response, 200, { elegido: designConfig.iconos });
    return;
  }
  if (requestUrl.pathname === `${ICON_LIBRARY_PATH}/muestra` && request.method === "GET") {
    const setSlug = requestUrl.searchParams.get("set") ?? "";
    const styleSlug = requestUrl.searchParams.get("estilo") ?? "";
    if (!SLUG_PATTERN.test(setSlug) || !SLUG_PATTERN.test(styleSlug)) {
      sendJson(response, 400, { error: "Parámetros inválidos" });
      return;
    }
    sendJson(response, 200, { iconos: await readSamples(setSlug, styleSlug) });
    return;
  }
  response.statusCode = 404;
  response.end();
};

export const iconLibrary = (): Plugin => ({
  name: "react-scan-lens-icon-library",
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      if (!request.url?.startsWith(ICON_LIBRARY_PATH)) {
        next();
        return;
      }
      handleRequest(request, response).catch((error: Error) => {
        sendJson(response, 502, { error: error.message });
      });
    });
  },
});
