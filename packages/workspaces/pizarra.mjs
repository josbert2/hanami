// Pizarra: Excalidraw whiteboards per workspace, drawn by you (the Pizarra view) or by an agent (the "pizarra" MCP).
// Each board is a JSON file in ~/.config/react-scan-lens/pizarras/<workspaceId>/<id>.json with Excalidraw's scene
// (elements, appState, files). What an agent draws goes to `pending` as Excalidraw element skeletons or Mermaid code:
// the view turns them into real elements (convertToExcalidrawElements / mermaid-to-excalidraw, which need a browser),
// adds them to the scene and saves, so an agent never overwrites what you are drawing.
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { homedir } from "node:os";
import { join } from "node:path";
import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
const { z } = await import(pathToFileURL(createRequire(import.meta.resolve("@anthropic-ai/claude-agent-sdk")).resolve("zod")).href);

const ROOT = join(homedir(), ".config", "react-scan-lens", "pizarras");
const SAFE_ID = /^[\w-]{1,80}$/;
const NAME_MAX = 120;
const PENDING_MAX = 2000;

export class PizarraError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const directoryOf = (workspaceId) => {
  if (!SAFE_ID.test(String(workspaceId))) throw new PizarraError(400, "Workspace no válido");
  return join(ROOT, workspaceId);
};
const fileOf = (workspaceId, id) => {
  if (!SAFE_ID.test(String(id))) throw new PizarraError(400, "Pizarra no válida");
  return join(directoryOf(workspaceId), `${id}.json`);
};
const readFile = (workspaceId, id) => {
  const file = fileOf(workspaceId, id);
  if (!existsSync(file)) throw new PizarraError(404, "Esa pizarra ya no existe");
  return JSON.parse(readFileSync(file, "utf8"));
};
const writeFile = (board) => {
  mkdirSync(directoryOf(board.workspaceId), { recursive: true });
  const file = fileOf(board.workspaceId, board.id);
  writeFileSync(`${file}.tmp`, JSON.stringify(board));
  renameSync(`${file}.tmp`, file);
  return board;
};
const metaOf = (board) => ({ id: board.id, name: board.name, workspaceId: board.workspaceId, createdAt: board.createdAt, updatedAt: board.updatedAt, by: board.by ?? "tu", count: (board.elements ?? []).filter((element) => !element.isDeleted).length, pending: (board.pending ?? []).length });

export const listPizarras = (workspaceId) => {
  const directory = directoryOf(workspaceId);
  if (!existsSync(directory)) return [];
  return readdirSync(directory)
    .filter((name) => name.endsWith(".json"))
    .flatMap((name) => {
      try {
        return [metaOf(JSON.parse(readFileSync(join(directory, name), "utf8")))];
      } catch {
        return [];
      }
    })
    .sort((first, second) => second.updatedAt - first.updatedAt);
};

export const readPizarra = (workspaceId, id) => readFile(workspaceId, id);

export const createPizarra = (workspaceId, { name, by = "tu" } = {}) => {
  const now = Date.now();
  const clean = String(name ?? "").trim().slice(0, NAME_MAX) || "Pizarra sin nombre";
  return writeFile({ id: randomUUID().slice(0, 8), workspaceId, name: clean, createdAt: now, updatedAt: now, by, elements: [], appState: {}, files: {}, pending: [] });
};

/** What the view saves: the scene, a new name, and which pending drawings it already turned into elements. */
export const savePizarra = (workspaceId, id, { elements, appState, files, name, consumed }) => {
  const board = readFile(workspaceId, id);
  if (Array.isArray(elements)) board.elements = elements;
  if (appState && typeof appState === "object") board.appState = appState;
  if (files && typeof files === "object") board.files = files;
  if (typeof name === "string" && name.trim()) board.name = name.trim().slice(0, NAME_MAX);
  if (Array.isArray(consumed) && consumed.length) board.pending = (board.pending ?? []).filter((entry) => !consumed.includes(entry.id));
  board.updatedAt = Date.now();
  return metaOf(writeFile(board));
};

export const deletePizarra = (workspaceId, id) => {
  const file = fileOf(workspaceId, id);
  if (existsSync(file)) rmSync(file);
};

const addPending = (workspaceId, id, entry) => {
  const board = readFile(workspaceId, id);
  board.pending = [...(board.pending ?? []), { id: randomUUID().slice(0, 8), at: Date.now(), ...entry }].slice(-PENDING_MAX);
  board.updatedAt = Date.now();
  writeFile(board);
  return board;
};

// The agent's shapes, in Spanish, to Excalidraw element skeletons (ExcalidrawElementSkeleton).
const TYPES = { rectangulo: "rectangle", elipse: "ellipse", rombo: "diamond", texto: "text", flecha: "arrow", linea: "line" };
const COLORS = {
  negro: "#1e1e1e", gris: "#868e96", rojo: "#e03131", naranja: "#f08c00", amarillo: "#ffd43b", verde: "#2f9e44", azul: "#1971c2", celeste: "#a5d8ff",
  violeta: "#6741d9", rosa: "#e64980", blanco: "#ffffff", transparente: "transparent",
};
const colorOf = (value) => (value ? (COLORS[String(value).toLowerCase()] ?? String(value)) : undefined);
const skeletonOf = (shape) => {
  const type = TYPES[shape.tipo];
  const base = { type, x: shape.x ?? 0, y: shape.y ?? 0, ...(shape.id && { id: shape.id }), ...(shape.color && { strokeColor: colorOf(shape.color) }) };
  if (type === "text") return { ...base, text: shape.texto ?? "", ...(shape.tamano && { fontSize: shape.tamano }) };
  if (type === "arrow" || type === "line") {
    const points = shape.puntos?.length ? shape.puntos : [[0, 0], [shape.ancho ?? 160, shape.alto ?? 0]];
    return {
      ...base,
      ...(shape.puntos?.length ? { points } : { width: shape.ancho ?? 160, height: shape.alto ?? 0 }),
      ...(shape.desde && { start: { id: shape.desde } }),
      ...(shape.hasta && { end: { id: shape.hasta } }),
      ...(shape.texto && { label: { text: shape.texto } }),
      ...(shape.punteada && { strokeStyle: "dashed" }),
      ...(type === "arrow" && shape.sin_punta && { endArrowhead: null }),
    };
  }
  return {
    ...base,
    width: shape.ancho ?? 160,
    height: shape.alto ?? 80,
    ...(shape.fondo && { backgroundColor: colorOf(shape.fondo), fillStyle: "solid" }),
    ...(shape.texto && { label: { text: shape.texto, ...(shape.tamano && { fontSize: shape.tamano }) } }),
    ...(shape.punteada && { strokeStyle: "dashed" }),
    ...(type !== "ellipse" && { roundness: { type: 3 } }),
  };
};

// What an agent reads of a board: each element on one line, with what it needs to draw next to it or connect to it.
const describe = (board) => {
  const live = (board.elements ?? []).filter((element) => !element.isDeleted);
  const texts = new Map(live.filter((element) => element.type === "text" && element.containerId).map((element) => [element.containerId, element.text]));
  const lines = live
    .filter((element) => !(element.type === "text" && element.containerId))
    .map((element) => {
      const text = element.type === "text" ? element.text : texts.get(element.id);
      const links = element.type === "arrow" ? ` · de ${element.startBinding?.elementId ?? "—"} a ${element.endBinding?.elementId ?? "—"}` : "";
      return `- ${element.id} · ${element.type} · x ${Math.round(element.x)} y ${Math.round(element.y)} · ${Math.round(element.width)}×${Math.round(element.height)}${text ? ` · «${String(text).replace(/\s+/g, " ").slice(0, 80)}»` : ""}${links}`;
    });
  const pending = (board.pending ?? []).length;
  const xs = live.map((element) => element.x + element.width);
  const ys = live.map((element) => element.y + element.height);
  const extent = live.length ? `Ocupa hasta x ${Math.round(Math.max(...xs))}, y ${Math.round(Math.max(...ys))}.` : "Está vacía.";
  return [`Pizarra «${board.name}» (${board.id}): ${live.length} elementos. ${extent}`, ...lines, pending ? `(${pending} dibujos tuyos esperan a que el usuario abra la pizarra para aparecer)` : ""].filter(Boolean).join("\n");
};

const SHAPE = z.object({
  tipo: z.enum(["rectangulo", "elipse", "rombo", "texto", "flecha", "linea"]),
  id: z.string().optional().describe("Id propio para conectarle flechas después (desde/hasta)"),
  x: z.number().optional(),
  y: z.number().optional(),
  ancho: z.number().optional(),
  alto: z.number().optional(),
  texto: z.string().optional().describe("Texto: la etiqueta dentro de la figura o de la flecha, o el texto suelto"),
  tamano: z.number().optional().describe("Tamaño de letra (20 por defecto)"),
  color: z.string().optional().describe("Color del trazo: negro, gris, rojo, naranja, amarillo, verde, azul, celeste, violeta, rosa o #hex"),
  fondo: z.string().optional().describe("Relleno de la figura, mismos colores"),
  desde: z.string().optional().describe("Flecha o línea: id de la figura donde empieza"),
  hasta: z.string().optional().describe("Flecha o línea: id de la figura donde termina"),
  puntos: z.array(z.array(z.number())).optional().describe("Flecha o línea: puntos [x, y] relativos a x, y"),
  punteada: z.boolean().optional(),
  sin_punta: z.boolean().optional(),
});

const text = (value) => ({ content: [{ type: "text", text: value }] });
const safely = (run) => async (args) => {
  try {
    return text(await run(args));
  } catch (error) {
    return { ...text(error.message), isError: true };
  }
};

export const PIZARRA_RULES = `Pizarra: este workspace tiene pizarras de Excalidraw (vista Pizarra) con las herramientas del servidor "pizarra". Úsalas cuando el usuario pida dibujar, diagramar, esquematizar o explicar algo visual: diagramas de flujo, arquitectura, wireframes, mapas. Para diagramas de flujo o secuencia prefiere dibujar_mermaid; para lo libre, dibujar con figuras de unos 160×80 separadas 60-80 px y flechas con desde/hasta. Antes de agregar a una pizarra que ya tiene cosas, léela con leer_pizarra para no encimar. Al terminar dile en una línea qué dibujaste y en qué pizarra.`;

export const pizarraServer = (workspaceId, onChange = () => {}) =>
  createSdkMcpServer({
    name: "pizarra",
    version: "1.0.0",
    tools: [
      tool("listar_pizarras", "Las pizarras de este workspace: id, nombre y cuántos elementos tienen.", {}, safely(() => {
        const boards = listPizarras(workspaceId);
        return boards.length ? boards.map((board) => `- ${board.id} · «${board.name}» · ${board.count} elementos`).join("\n") : "Este workspace todavía no tiene pizarras: crea una con crear_pizarra.";
      })),
      tool("crear_pizarra", "Crea una pizarra vacía en este workspace y devuelve su id.", { nombre: z.string() }, safely(({ nombre }) => {
        const board = createPizarra(workspaceId, { name: nombre, by: "claude" });
        onChange(board.id);
        return `Pizarra «${board.name}» creada: ${board.id}.`;
      })),
      tool("leer_pizarra", "Lo que hay en una pizarra: cada elemento con su id, tipo, posición, tamaño y texto.", { id: z.string() }, safely(({ id }) => describe(readPizarra(workspaceId, id)))),
      tool(
        "dibujar",
        "Agrega figuras, textos, flechas y líneas a una pizarra. Coordenadas en px (x hacia la derecha, y hacia abajo). Dale id a las figuras para conectarlas con flechas (desde/hasta); el texto de una figura va centrado adentro.",
        { id: z.string().describe("Id de la pizarra"), elementos: z.array(SHAPE).min(1).max(300) },
        safely(({ id, elementos }) => {
          addPending(workspaceId, id, { kind: "skeleton", elements: elementos.map(skeletonOf) });
          onChange(id);
          return `Dibujé ${elementos.length} elementos en la pizarra ${id}.`;
        }),
      ),
      tool(
        "dibujar_mermaid",
        "Dibuja un diagrama escrito en Mermaid (flowchart, sequenceDiagram, classDiagram) como elementos editables de Excalidraw.",
        { id: z.string().describe("Id de la pizarra"), codigo: z.string().describe("El diagrama en Mermaid"), x: z.number().optional(), y: z.number().optional() },
        safely(({ id, codigo, x, y }) => {
          addPending(workspaceId, id, { kind: "mermaid", code: codigo, x: x ?? null, y: y ?? null });
          onChange(id);
          return `Dibujé el diagrama en la pizarra ${id}.`;
        }),
      ),
      tool("borrar_elementos", "Borra elementos de una pizarra por su id (los de leer_pizarra).", { id: z.string(), ids: z.array(z.string()).min(1) }, safely(({ id, ids }) => {
        addPending(workspaceId, id, { kind: "delete", ids });
        onChange(id);
        return `Borré ${ids.length} elementos de la pizarra ${id}.`;
      })),
    ],
  });
