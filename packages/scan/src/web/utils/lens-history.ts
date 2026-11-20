import { signal } from "@preact/signals";
import { LENS_HISTORY_ENDPOINT, REACT_SCAN_ROOT_ID } from "~web/constants";
import { buildLensApiUrl } from "./build-lens-api-url";

// What was copied, created and sent from Lens on this page's project (docs/mockups manual-20261120-historial, variante 3).
// The lens server keeps it by origin, so each emulated project (its own port) has its own.
export type LensHistoryKind = "copiado" | "creado" | "enviado";

export interface LensHistoryItem {
  id: string;
  kind: LensHistoryKind;
  title: string;
  text?: string;
  previewUrl?: string;
  link?: string;
  meta?: string;
  origin: string;
  url: string;
  at: number;
}

export type NewLensHistoryItem = Pick<LensHistoryItem, "kind" | "title"> &
  Partial<Pick<LensHistoryItem, "text" | "previewUrl" | "link" | "meta">>;

export const signalIsLensHistoryOpen = /* @__PURE__ */ signal(false);
// Bumped after every save, so an open panel reloads.
export const signalLensHistoryVersion = /* @__PURE__ */ signal(0);

const TITLE_MAX_CHARS = 80;
const LENS_INTERACTION_WINDOW_MS = 2000;

export const recordLensHistory = (entry: NewLensHistoryItem) => {
  void fetch(buildLensApiUrl(LENS_HISTORY_ENDPOINT), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...entry, origin: window.location.origin, url: window.location.href }),
  })
    .then(() => {
      signalLensHistoryVersion.value += 1;
    })
    .catch(() => {});
};

export const fetchLensHistory = async (): Promise<Array<LensHistoryItem>> => {
  const response = await fetch(
    buildLensApiUrl(`${LENS_HISTORY_ENDPOINT}?origen=${encodeURIComponent(window.location.origin)}`),
  );
  if (!response.ok) throw new Error(`El historial no respondió (${response.status})`);
  return ((await response.json()) as { items: Array<LensHistoryItem> }).items;
};

export const deleteLensHistoryItem = async (id: string) => {
  await fetch(buildLensApiUrl(LENS_HISTORY_ENDPOINT), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ borrar: id }),
  });
  signalLensHistoryVersion.value += 1;
};

// "# Feature «E»…" → "Feature «E»…": the first line that says something, short.
export const titleFromText = (text: string) => {
  const firstLine = text.split("\n").find((line) => line.trim()) ?? "";
  const clean = firstLine.replace(/^[#>*\-\s]+/, "").trim();
  return clean.length > TITLE_MAX_CHARS ? `${clean.slice(0, TITLE_MAX_CHARS - 1)}…` : clean || "Texto copiado";
};

const describeText = (text: string) => {
  const lines = text.split("\n").length;
  return lines > 1 ? `${lines} líneas` : `${text.length} caracteres`;
};

// Copies made from Lens (any of its buttons) go to the history; the page's own copies don't: a copy counts when the
// last click or key press happened inside Lens' root.
let lastLensInteractionAt = 0;
let skipNextCopy = false;
let isClipboardHooked = false;

export const copyWithoutHistory = (write: () => Promise<void>) => {
  skipNextCopy = true;
  return write().finally(() => {
    skipNextCopy = false;
  });
};

const isFromLens = () => {
  if (skipNextCopy) return false;
  return Date.now() - lastLensInteractionAt < LENS_INTERACTION_WINDOW_MS;
};

export const installLensClipboardHistory = () => {
  if (isClipboardHooked || !navigator.clipboard) return;
  isClipboardHooked = true;
  const markInteraction = (event: Event) => {
    const isInLens = event
      .composedPath()
      .some((target) => target instanceof HTMLElement && target.id === REACT_SCAN_ROOT_ID);
    if (isInLens) lastLensInteractionAt = Date.now();
  };
  window.addEventListener("pointerdown", markInteraction, true);
  window.addEventListener("keydown", markInteraction, true);

  const clipboard = navigator.clipboard;
  const writeText = clipboard.writeText.bind(clipboard);
  const write = clipboard.write?.bind(clipboard);
  clipboard.writeText = async (text: string) => {
    const shouldRecord = isFromLens() && text.trim().length > 0;
    await writeText(text);
    if (shouldRecord) recordLensHistory({ kind: "copiado", title: titleFromText(text), text, meta: describeText(text) });
  };
  if (write) {
    clipboard.write = async (items: ClipboardItems) => {
      const shouldRecord = isFromLens();
      await write(items);
      if (!shouldRecord) return;
      const textItem = items.find((item) => item.types.includes("text/plain"));
      if (textItem && !items.some((item) => item.types.some((type) => type.startsWith("image/")))) {
        const text = await (await textItem.getType("text/plain")).text();
        recordLensHistory({ kind: "copiado", title: titleFromText(text), text, meta: describeText(text) });
      } else {
        recordLensHistory({ kind: "copiado", title: "Imagen copiada", meta: "Imagen" });
      }
    };
  }
};
