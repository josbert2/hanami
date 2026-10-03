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
