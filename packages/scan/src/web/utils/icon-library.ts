import { signal } from "@preact/signals";
import type { AgentationAnnotation } from "./agentation-server";
import { updateAnnotationAttributes } from "./agentation-server";
import { buildLensApiUrl } from "./build-lens-api-url";

export interface IconSet {
  set: string;
  name: string;
  icons: number;
  styles: Array<string>;
  default_style: string;
  license?: string;
}

export interface IconChoice {
  set: string;
  estilo: string;
  nombre: string;
}

interface IconLibraryState {
  status: "idle" | "loading" | "ready" | "error";
  sets: Array<IconSet>;
  choice: IconChoice | null;
  error: string;
}

export const ICON_LIBRARY_PATH = "/__react-scan/iconos";
export const ICON_LIBRARY_ATTRIBUTE = "iconos";

export const signalIconLibrary = signal<IconLibraryState>({
  status: "idle",
  sets: [],
  choice: null,
  error: "",
});

const requestJson = async <Result>(path: string, init?: RequestInit) => {
  const response = await fetch(buildLensApiUrl(path), init);
  const body = await response.json();
  if (!response.ok) throw new Error(body?.error ?? `HTTP ${response.status}`);
  return body as Result;
};

export const loadIconLibrary = async () => {
  const currentState = signalIconLibrary.peek();
  if (currentState.status === "loading" || currentState.status === "ready") return currentState;
  signalIconLibrary.value = { ...currentState, status: "loading" };
  try {
    const result = await requestJson<{ sets: Array<IconSet>; elegido: IconChoice | null }>(ICON_LIBRARY_PATH);
    signalIconLibrary.value = { status: "ready", sets: result.sets, choice: result.elegido, error: "" };
  } catch (error) {
    signalIconLibrary.value = { ...currentState, status: "error", error: (error as Error).message };
  }
  return signalIconLibrary.peek();
};

export const saveIconChoice = async (setSlug: string, styleSlug: string) => {
  const result = await requestJson<{ elegido: IconChoice | null }>(ICON_LIBRARY_PATH, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ set: setSlug, estilo: styleSlug }),
  });
  signalIconLibrary.value = { ...signalIconLibrary.peek(), choice: result.elegido };
  return result.elegido;
};

export const findIconSet = (setSlug: string | undefined) =>
  signalIconLibrary.value.sets.find((iconSet) => iconSet.set === setSlug);

// The line the agent reads: which library and style to use, and how to pull the SVGs.
export const formatIconLibraryLine = (choice: IconChoice | null) =>
  choice
    ? `${choice.nombre} (set \`${choice.set}\`, estilo \`${choice.estilo}\`). Búscalos con mcp__mobbin-clone__search_icons y pega el SVG de mcp__mobbin-clone__get_icon; nada de emojis ni de otra librería.`
    : "Hay una librería local de iconos en mcp__mobbin-clone (list_icon_sets, search_icons, get_icon); no hay una fija, usa la que ya usa el proyecto.";

export const attachIconLibrary = async (annotation: AgentationAnnotation) => {
  if (annotation.attributes?.[ICON_LIBRARY_ATTRIBUTE]) return false;
  const { status, choice } = await loadIconLibrary();
  if (status !== "ready") return false;
  await updateAnnotationAttributes(annotation, {
    [ICON_LIBRARY_ATTRIBUTE]: formatIconLibraryLine(choice),
  });
  return true;
};
