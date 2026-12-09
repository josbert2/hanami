import { signal } from "@preact/signals";
import { WORKSPACES_URL } from "~web/constants";
import { readSavedDestination } from "~web/views/toolbar/agentation-send-bar";
import { readDetailLevel } from "./agentation-bridge";
import { type AgentationAnnotation, updateAnnotationAttributes } from "./agentation-server";
import { playEventSound } from "./agentation-sounds";
import { formatAnnotationOutput } from "./format-annotation-detail";
import { readLocalStorage, saveLocalStorage } from "./helpers";

// The chat on the page's right side: a normal Workspaces session of the page's workspace (/api/lens/chat). With it
// open, what you mark with Agentation lands here as an attachment instead of going to the board.

export interface LensChatMark {
  id: string;
  title: string;
  detail: string;
}

export interface LensChatItem {
  id: string;
  role: "user" | "assistant";
  text: string;
  /** what you marked, for a message of yours that carried marks */
  marks?: Array<string>;
}

interface LensChatSession {
  workspaceId: string;
  workspaceName: string;
  sessionId: string;
}

export interface LensChatImage {
  id: string;
  name: string;
  mediaType: string;
  data: string;
  previewUrl: string;
}

export interface LensChatPlace {
  id: string;
  name: string;
  color: string | null;
}

export interface LensChatSessionOption {
  sessionId: string;
  title: string;
  lastModified: number;
  isLive: boolean;
}

const OPEN_STORAGE_KEY = "react-scan-lens-chat-open";
// One conversation per page origin: coming back to the page picks it up again.
const SESSION_STORAGE_KEY = `react-scan-lens-chat-session:${typeof window === "undefined" ? "" : window.location.origin}`;
// Matches LENS_CHAT_MARKS in the Workspaces server.
const MARKS_HEADER = "Marcas en la página:";
const POLL_MS = 1200;
const IDLE_POLL_MS = 6000;
const TITLE_MAX_CHARS = 60;
const TARGET_STORAGE_KEY = `react-scan-lens-chat-target:${typeof window === "undefined" ? "" : window.location.origin}`;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
const MAX_IMAGES = 6;
const TEXT_FILE_MAX_BYTES = 200_000;

export const signalIsLensChatOpen = signal<boolean>(readLocalStorage<boolean>(OPEN_STORAGE_KEY) ?? false);
/** Closing: the panel plays its way out before it unmounts. */
export const signalIsLensChatClosing = signal(false);
const CLOSE_MS = 180;
export const signalLensChatMarks = signal<Array<LensChatMark>>([]);
export const signalLensChatSession = signal<LensChatSession | null>(readLocalStorage<LensChatSession>(SESSION_STORAGE_KEY));
export const signalLensChatItems = signal<Array<LensChatItem>>([]);
export const signalLensChatRun = signal<{ state: string; activity: string } | null>(null);
export const signalLensChatSending = signal(false);
export const signalLensChatError = signal<string | null>(null);
export const signalLensChatImages = signal<Array<LensChatImage>>([]);
/** Where a new conversation goes when you picked it (else the page's workspace). */
export const signalLensChatTarget = signal<LensChatPlace | null>(readLocalStorage<LensChatPlace>(TARGET_STORAGE_KEY));
export const signalLensChatPlaces = signal<{ workspace: LensChatPlace | null; workspaces: Array<LensChatPlace>; sessions: Array<LensChatSessionOption> } | null>(null);

// The workspaces you can send to and the recent sessions of the current one, for the composer's picker.
export const loadLensChatPlaces = async (workspaceId?: string | null) => {
  try {
    const query = new URLSearchParams({ origin: window.location.origin, agent: readSavedDestination() ?? "" });
    const chosen = workspaceId ?? signalLensChatSession.value?.workspaceId ?? signalLensChatTarget.value?.id;
    if (chosen) query.set("workspaceId", chosen);
    const response = await fetch(`${WORKSPACES_URL}/api/lens/chat/sessions?${query}`);
    if (response.ok) signalLensChatPlaces.value = await response.json();
  } catch {
    // Without Workspaces the picker just stays as it was.
  }
};

// Picking a session continues it here; picking a workspace starts a new conversation there.
export const chooseLensChatSession = (place: LensChatPlace, sessionId: string) => {
  startNewLensChat();
  signalLensChatSession.value = { workspaceId: place.id, workspaceName: place.name, sessionId };
  saveLocalStorage(SESSION_STORAGE_KEY, signalLensChatSession.value);
  void refreshLensChat();
};

export const chooseLensChatWorkspace = (place: LensChatPlace) => {
  startNewLensChat();
  signalLensChatTarget.value = place;
  saveLocalStorage(TARGET_STORAGE_KEY, place);
  void loadLensChatPlaces(place.id);
};

const readFile = (file: File, as: "dataUrl" | "text") =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    if (as === "dataUrl") reader.readAsDataURL(file);
    else reader.readAsText(file);
  });

// Files dropped, pasted or picked: images go with the message as images; text files go in as attachments.
export const addLensChatFiles = async (files: Iterable<File>) => {
  signalLensChatError.value = null;
  for (const file of files) {
    if (IMAGE_TYPES.has(file.type)) {
      if (signalLensChatImages.value.length >= MAX_IMAGES) {
        signalLensChatError.value = `Hasta ${MAX_IMAGES} imágenes por mensaje`;
        break;
      }
      const dataUrl = await readFile(file, "dataUrl");
      const id = `${file.name}-${file.size}-${file.lastModified}`;
      if (signalLensChatImages.value.some((image) => image.id === id)) continue;
      signalLensChatImages.value = [...signalLensChatImages.value, { id, name: file.name || "imagen", mediaType: file.type, data: dataUrl.slice(dataUrl.indexOf(",") + 1), previewUrl: dataUrl }];
    } else if (file.size <= TEXT_FILE_MAX_BYTES && (file.type.startsWith("text/") || /\.(md|txt|json|csv|tsx?|jsx?|css|html|php|py|ya?ml|log)$/i.test(file.name))) {
      const content = await readFile(file, "text");
      signalLensChatMarks.value = [...signalLensChatMarks.value, { id: `file-${file.name}-${file.size}`, title: file.name, detail: `Archivo adjunto ${file.name}:\n\n\`\`\`\n${content}\n\`\`\`` }];
    } else {
      signalLensChatError.value = `«${file.name}» no se puede adjuntar: solo imágenes o archivos de texto`;
    }
  }
};

export const removeLensChatImage = (imageId: string) => {
  signalLensChatImages.value = signalLensChatImages.value.filter((image) => image.id !== imageId);
};

export const setLensChatOpen = (isOpen: boolean) => {
  saveLocalStorage(OPEN_STORAGE_KEY, isOpen);
  if (isOpen) {
    signalIsLensChatClosing.value = false;
    signalIsLensChatOpen.value = true;
    void refreshLensChat();
    void loadLensChatPlaces();
    return;
  }
  if (!signalIsLensChatOpen.value || signalIsLensChatClosing.value) return;
  signalIsLensChatClosing.value = true;
  window.setTimeout(() => {
    if (!signalIsLensChatClosing.value) return;
    signalIsLensChatClosing.value = false;
    signalIsLensChatOpen.value = false;
  }, CLOSE_MS);
};

export const startNewLensChat = () => {
  signalLensChatSession.value = null;
  signalLensChatItems.value = [];
  signalLensChatRun.value = null;
  signalLensChatError.value = null;
  saveLocalStorage(SESSION_STORAGE_KEY, null);
};

const markTitle = (annotation: AgentationAnnotation) => {
  const comment = (annotation.comment ?? "").trim().split("\n")[0];
  const element = (annotation.element ?? "Elemento").trim();
  return (comment ? `${element}: ${comment}` : element).slice(0, TITLE_MAX_CHARS);
};

// Agentation made the annotation (enriched, with its capture): it becomes a chip in the chat's box.
export const addAnnotationToLensChat = async (annotation: AgentationAnnotation) => {
  const fresh = ((await updateAnnotationAttributes(annotation, {}).catch(() => null)) as AgentationAnnotation | null) ?? annotation;
  if (signalLensChatMarks.value.some((mark) => mark.id === fresh.id)) return;
  signalLensChatMarks.value = [...signalLensChatMarks.value, { id: fresh.id, title: markTitle(fresh), detail: formatAnnotationOutput(fresh, readDetailLevel()) }];
  playEventSound("sent");
};

export const removeLensChatMark = (markId: string) => {
  signalLensChatMarks.value = signalLensChatMarks.value.filter((mark) => mark.id !== markId);
};

// A message of yours carries its marks after MARKS_HEADER: the chat shows your words and one chip per mark.
const splitMarks = (item: LensChatItem): LensChatItem => {
  if (item.role !== "user") return item;
  const at = item.text.indexOf(`\n\n${MARKS_HEADER}`);
  if (at === -1) return item;
  const marks = item.text
    .slice(at + MARKS_HEADER.length + 2)
    .split(/\n\n(?=\d+\. )/)
    .map((block) => block.trim().split("\n")[0].replace(/^\d+\.\s*/, ""))
    .filter(Boolean);
  return { ...item, text: item.text.slice(0, at).trim(), marks };
};

let pollTimer: number | null = null;

export const refreshLensChat = async () => {
  const session = signalLensChatSession.value;
  if (pollTimer) window.clearTimeout(pollTimer);
  pollTimer = null;
  if (!session) return;
  try {
    const query = new URLSearchParams({ workspaceId: session.workspaceId, sessionId: session.sessionId });
    const response = await fetch(`${WORKSPACES_URL}/api/lens/chat?${query}`);
    if (response.status === 404) {
      startNewLensChat();
      return;
    }
    if (!response.ok) throw new Error(`Workspaces ${response.status}`);
    const data: { items: Array<LensChatItem>; run: { state: string; activity: string } | null } = await response.json();
    const wasRunning = Boolean(signalLensChatRun.value);
    signalLensChatItems.value = data.items.map(splitMarks);
    signalLensChatRun.value = data.run;
    if (wasRunning && !data.run) playEventSound("done");
  } catch {
    // Workspaces is down for a moment: the next round tries again.
  }
  if (signalIsLensChatOpen.value && signalLensChatSession.value) {
    pollTimer = window.setTimeout(() => void refreshLensChat(), signalLensChatRun.value || signalLensChatSending.value ? POLL_MS : IDLE_POLL_MS);
  }
};

export const sendLensChat = async (text: string, workspaceId: string | null) => {
  const marks = signalLensChatMarks.value;
  const images = signalLensChatImages.value;
  if (signalLensChatSending.value || (!text.trim() && !marks.length && !images.length)) return false;
  signalLensChatSending.value = true;
  signalLensChatError.value = null;
  const session = signalLensChatSession.value;
  // Shown right away; the transcript replaces it on the next read.
  signalLensChatItems.value = [...signalLensChatItems.value, { id: `local-${Date.now()}`, role: "user", text: text.trim(), marks: [...marks.map((mark) => mark.title), ...images.map((image) => image.name)] }];
  try {
    const response = await fetch(`${WORKSPACES_URL}/api/lens/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agent: readSavedDestination(),
        origin: window.location.origin,
        workspaceId: session?.workspaceId ?? signalLensChatTarget.value?.id ?? workspaceId,
        sessionId: session?.sessionId ?? null,
        text,
        attachments: marks.map(({ title, detail }) => ({ title, detail })),
        images: images.map(({ mediaType, data }) => ({ mediaType, data })),
      }),
    });
    const data: { error?: string; workspaceId?: string; workspaceName?: string; sessionId?: string | null } = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error ?? `Workspaces ${response.status}`);
    if (data.sessionId && data.workspaceId) {
      signalLensChatSession.value = { workspaceId: data.workspaceId, workspaceName: data.workspaceName ?? "", sessionId: data.sessionId };
      saveLocalStorage(SESSION_STORAGE_KEY, signalLensChatSession.value);
    }
    signalLensChatMarks.value = [];
    signalLensChatImages.value = [];
    void loadLensChatPlaces();
    signalLensChatRun.value = { state: "working", activity: "Leyendo tu pedido" };
    return true;
  } catch (error) {
    signalLensChatItems.value = signalLensChatItems.value.filter((item) => !item.id.startsWith("local-"));
    signalLensChatError.value = error instanceof Error ? error.message : "No pude enviarlo";
    playEventSound("error");
    return false;
  } finally {
    signalLensChatSending.value = false;
    void refreshLensChat();
  }
};
