import { signal } from "@preact/signals";
import { buildLensApiUrl } from "./build-lens-api-url";

const KITS_PATH = "/__react-scan/kits";

export type KitMode = "defecto" | "preguntar";

export interface LensKit {
  id: string;
  nombre: string;
  tipo: string;
  skills: Array<string>;
  comandos: Array<string>;
  agente: string;
  iconos: string;
  prompt: string;
  pantallas: Array<KitScreen>;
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

export interface KitCatalogEntry {
  name: string;
  description: string;
  category?: string;
}

export interface KitCatalog {
  skills: Array<KitCatalogEntry>;
  comandos: Array<KitCatalogEntry>;
  agentes: Array<KitCatalogEntry>;
}

export const signalKits = /* @__PURE__ */ signal<Array<LensKit>>([]);
export const signalKitMode = /* @__PURE__ */ signal<KitMode>("defecto");
export const signalKitsError = /* @__PURE__ */ signal<string | null>(null);
// Bumped after each save, so a preview of the prompt can refresh from what is stored.
export const signalKitsSavedAt = /* @__PURE__ */ signal(0);

const requestKits = async <Result>(path: string, init?: RequestInit): Promise<Result> => {
  const response = await fetch(buildLensApiUrl(`${KITS_PATH}${path}`), {
    ...init,
    headers: { "Content-Type": "application/json" },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? `Kits ${response.status}`);
  return data;
};

export const loadKits = async () => {
  try {
    const { kits, modo } = await requestKits<{ kits: Array<LensKit>; modo: KitMode }>("");
    signalKits.value = kits;
    signalKitMode.value = modo;
    signalKitsError.value = null;
  } catch (error) {
    signalKitsError.value = error instanceof Error ? error.message : String(error);
  }
};

export const fetchKitCatalog = () => requestKits<KitCatalog>("/catalogo");

export const saveKit = async (kit: LensKit) => {
  signalKits.value = signalKits.peek().map((savedKit) => (savedKit.id === kit.id ? kit : savedKit));
  await requestKits(`/${encodeURIComponent(kit.id)}`, { method: "PUT", body: JSON.stringify(kit) });
  signalKitsSavedAt.value = Date.now();
};

export const searchKitScreens = async (query: string) => {
  const response = await fetch(
    buildLensApiUrl(`/__react-scan/referencias/buscar?q=${encodeURIComponent(query)}`),
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? `Búsqueda ${response.status}`);
  return (data.referencias ?? []) as Array<KitScreen>;
};

export const fetchKitPreview = (kitId: string) =>
  requestKits<{ vista: string }>(`/${encodeURIComponent(kitId)}/vista`).then((data) => data.vista);

export const fetchRequestPreview = (
  annotationId: string,
  kitId: string | null,
  destination: string,
) => {
  const query = new URLSearchParams({
    ...(kitId && { kit: kitId }),
    ...(destination && { destino: destination }),
  });
  return requestKits<{ vista: string }>(
    `/pedido/${encodeURIComponent(annotationId)}?${query}`,
  ).then((data) => data.vista);
};

export const setKitMode = async (mode: KitMode) => {
  signalKitMode.value = mode;
  await requestKits("/ajustes", { method: "PUT", body: JSON.stringify({ modo: mode }) });
};

// Request states in the lens database (pedidos): one step for one request or mockup. Best effort: the lens
// keeps working without the database.
export const recordRequestState = (requestId: string, state: string, fields: Record<string, string> = {}) =>
  fetch(buildLensApiUrl(`${KITS_PATH}/pedidos/${encodeURIComponent(requestId)}`), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ estado: state, ...fields }),
  }).catch(() => undefined);

// Skills added to every request from this site (by page origin).
export const fetchProjectSkills = (origin: string) =>
  requestKits<{ origen: string; skills: Array<string> }>(`/proyecto?origen=${encodeURIComponent(origin)}`);

export const saveProjectSkills = (origin: string, skills: Array<string>) =>
  requestKits(`/proyecto?origen=${encodeURIComponent(origin)}`, { method: "PUT", body: JSON.stringify({ skills }) });

const slugify = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "kit";

export const createKit = async (name: string) => {
  const existingIds = new Set(signalKits.peek().map((kit) => kit.id));
  let kitId = slugify(name);
  for (let suffix = 2; existingIds.has(kitId); suffix++) kitId = `${slugify(name)}-${suffix}`;
  const kit: LensKit = { id: kitId, nombre: name.trim(), tipo: "", skills: [], comandos: [], agente: "", iconos: "", prompt: "", pantallas: [], pantallasAuto: false, orden: signalKits.peek().length };
  signalKits.value = [...signalKits.peek(), kit];
  await requestKits(`/${encodeURIComponent(kitId)}`, { method: "PUT", body: JSON.stringify(kit) });
  return kit;
};

export const deleteKit = async (kitId: string) => {
  signalKits.value = signalKits.peek().filter((kit) => kit.id !== kitId);
  await requestKits(`/${encodeURIComponent(kitId)}`, { method: "DELETE" });
};
