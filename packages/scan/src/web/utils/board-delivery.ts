import {
  BOARD_ARM_GRACE_MS,
  BOARD_MODE_STORAGE_KEY,
  BOARD_TITLE_MAX_CHARS,
  WORKSPACES_REQUEST_TIMEOUT_MS,
  WORKSPACES_URL,
} from "~web/constants";
import { readSavedDestination } from "~web/views/toolbar/agentation-send-bar";
import { isMockupArmed, readDetailLevel } from "./agentation-bridge";
import { type AgentationAnnotation, updateAnnotationAttributes } from "./agentation-server";
import { playEventSound } from "./agentation-sounds";
import { formatAnnotationOutput } from "./format-annotation-detail";
import { readLocalStorage, saveLocalStorage } from "./helpers";
import { refreshWorkspaceLens, signalWorkspaceLens } from "./workspaces-bridge";

export type BoardMode = "board" | "now" | "queue";

interface BoardModeOption {
  id: BoardMode;
  label: string;
  hint: string;
}

interface ArmedBoard {
  mode: BoardMode;
  comment: string;
  armedAt: number;
  closedAt: number | null;
}

export const BOARD_ATTRIBUTE = "tablero";
const BOARD_ACTIONS_ATTRIBUTE = "data-lens-board-actions";
const BOARD_MODE_OPTIONS: Array<BoardModeOption> = [
  { id: "board", label: "Solo al tablero", hint: "Queda como pedido; lo ejecutas cuando quieras" },
  { id: "now", label: "Tablero y ejecutar", hint: "Lo toma ahora, o en su próximo paso si está ocupado" },
  { id: "queue", label: "Tablero y a la cola", hint: "Cuando termine lo que está haciendo" },
];
const NEW_ANNOTATION_LABELS = new Set(["Add", "Agregar"]);

let armedBoard: ArmedBoard | null = null;

const readBoardMode = (): BoardMode => {
  const saved = readLocalStorage<string>(BOARD_MODE_STORAGE_KEY);
  return BOARD_MODE_OPTIONS.find((option) => option.id === saved)?.id ?? "now";
};

const readPopupText = (popup: Element) => popup.querySelector("textarea")?.value.trim() ?? "";

export const closeBoardArm = () => {
  if (armedBoard && !armedBoard.closedAt) armedBoard = { ...armedBoard, closedAt: Date.now() };
};

export const consumeArmedBoard = (annotation: AgentationAnnotation): BoardMode | null => {
  if (!armedBoard) return null;
  const windowEnd = (armedBoard.closedAt ?? Date.now()) + BOARD_ARM_GRACE_MS;
  const createdAt = annotation.timestamp ?? Date.now();
  if (createdAt < armedBoard.armedAt - BOARD_ARM_GRACE_MS || createdAt > windowEnd) return null;
  if ((annotation.comment ?? "").trim() !== armedBoard.comment) return null;
  const { mode } = armedBoard;
  armedBoard = null;
  return mode;
};

const findNativeSubmit = (popup: Element) => {
  const buttons = popup.querySelectorAll<HTMLButtonElement>("[data-editor-actions] button");
  return buttons[buttons.length - 1] ?? null;
};

const describeDestination = () => {
  const lens = signalWorkspaceLens.value;
  if (!lens?.workspace) return null;
  const isBusy = Boolean(lens.run && lens.run.state !== "idle");
  return { name: lens.workspace.name, color: lens.workspace.color, isBusy };
};

const styleMainButton = (button: HTMLButtonElement, accent: string) => {
  Object.assign(button.style, {
    height: "32px",
    padding: "0 14px",
    border: "0",
    borderRadius: "10px 0 0 10px",
    background: accent,
    color: "#062421",
    font: "600 12.5px/1 Inter, ui-sans-serif, system-ui, sans-serif",
    cursor: "pointer",
    whiteSpace: "nowrap",
  });
};

const renderBoardActions = (container: HTMLElement) => {
  const mode = readBoardMode();
  const option = BOARD_MODE_OPTIONS.find((candidate) => candidate.id === mode) ?? BOARD_MODE_OPTIONS[1];
  // Runs from Agentation's MutationObserver too: writing only what changed keeps it from feeding itself.
  const mainButton = container.querySelector<HTMLButtonElement>("[data-board-main]");
  if (mainButton && mainButton.textContent !== option.label) mainButton.textContent = option.label;
  for (const item of Array.from(container.querySelectorAll<HTMLElement>("[data-board-option]"))) {
    const background = item.dataset.boardOption === mode ? "rgba(255, 255, 255, 0.08)" : "transparent";
    if (item.style.background !== background) item.style.background = background;
  }
  const destinationLine = container.closest("[data-annotation-popup]")?.querySelector<HTMLElement>("[data-board-destination]");
  const destination = describeDestination();
  if (!destinationLine || !destination) return;
  const destinationKey = `${destination.name}:${destination.isBusy}`;
  if (destinationLine.dataset.boardDestination !== destinationKey) {
    destinationLine.dataset.boardDestination = destinationKey;
    destinationLine.innerHTML = `<i style="width:7px;height:7px;border-radius:99px;background:${destination.isBusy ? "#3b9eff" : "#3dd68c"};flex:none"></i><span>Va al tablero de <b style="color:#fff">${destination.name.replace(/[<>&]/g, "")}</b> · ${destination.isBusy ? "trabajando" : "libre"}</span>`;
  }
};

export const refreshBoardActions = (popup: Element) => {
  const container = popup.querySelector<HTMLElement>(`[${BOARD_ACTIONS_ATTRIBUTE}]`);
  if (container) renderBoardActions(container);
};

// A new annotation's "Agregar" becomes a split button: the main part adds it with the last choice (board only,
// board and run now, board and queue) and the arrow changes it. Agentation's own button stays, hidden, and is
// what actually creates the annotation; Enter in the box uses the same remembered choice.
export const injectBoardActions = (popup: Element) => {
  if (popup.querySelector(`[${BOARD_ACTIONS_ATTRIBUTE}]`) || !describeDestination()) return;
  const nativeSubmit = findNativeSubmit(popup);
  if (!nativeSubmit || !NEW_ANNOTATION_LABELS.has(nativeSubmit.textContent?.trim() ?? "")) return;
  const accent = getComputedStyle(nativeSubmit).backgroundColor || "#22d3c5";

  const armWith = (mode: BoardMode) => {
    armedBoard = { mode, comment: readPopupText(popup), armedAt: Date.now(), closedAt: null };
  };
  armWith(readBoardMode());
  popup.addEventListener("input", () => {
    if (armedBoard && !armedBoard.closedAt) armedBoard.comment = readPopupText(popup);
  });

  const container = document.createElement("div");
  container.setAttribute(BOARD_ACTIONS_ATTRIBUTE, "");
  Object.assign(container.style, { position: "relative", display: "inline-flex", marginLeft: "auto" });

  const mainButton = document.createElement("button");
  mainButton.type = "button";
  mainButton.dataset.boardMain = "";
  styleMainButton(mainButton, accent);
  mainButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (isMockupArmed()) armedBoard = null;
    else armWith(readBoardMode());
    nativeSubmit.click();
  });

  const arrowButton = document.createElement("button");
  arrowButton.type = "button";
  arrowButton.setAttribute("aria-label", "Más formas de agregar");
  arrowButton.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>';
  Object.assign(arrowButton.style, {
    width: "30px",
    height: "32px",
    border: "0",
    borderLeft: "1px solid rgba(0, 0, 0, 0.25)",
    borderRadius: "0 10px 10px 0",
    background: `linear-gradient(rgba(0, 0, 0, 0.14), rgba(0, 0, 0, 0.14)), ${accent}`,
    color: "#062421",
    display: "grid",
    placeItems: "center",
    cursor: "pointer",
  });

  const menu = document.createElement("div");
  Object.assign(menu.style, {
    position: "absolute",
    right: "0",
    bottom: "38px",
    width: "250px",
    padding: "6px",
    borderRadius: "14px",
    background: "#1f1f22",
    boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08), 0 18px 40px rgba(0,0,0,0.5)",
    display: "none",
    zIndex: "5",
  });
  for (const option of BOARD_MODE_OPTIONS) {
    const item = document.createElement("button");
    item.type = "button";
    item.dataset.boardOption = option.id;
    item.innerHTML = `<b style="display:block;font:600 12.5px/1.3 Inter,system-ui,sans-serif;color:#fff">${option.label}</b><small style="display:block;margin-top:2px;font:11.5px/1.35 Inter,system-ui,sans-serif;color:#a3a3a3">${option.hint}</small>`;
    Object.assign(item.style, { display: "block", width: "100%", padding: "8px 10px", border: "0", borderRadius: "10px", textAlign: "left", cursor: "pointer" });
    item.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      saveLocalStorage(BOARD_MODE_STORAGE_KEY, option.id);
      armWith(option.id);
      menu.style.display = "none";
      renderBoardActions(container);
    });
    menu.append(item);
  }
  arrowButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    menu.style.display = menu.style.display === "none" ? "block" : "none";
  });

  container.append(mainButton, arrowButton, menu);
  nativeSubmit.style.display = "none";
  nativeSubmit.insertAdjacentElement("afterend", container);

  const destinationLine = document.createElement("div");
  destinationLine.dataset.boardDestination = "";
  Object.assign(destinationLine.style, {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    margin: "8px 0 0",
    padding: "7px 10px",
    borderRadius: "10px",
    background: "rgba(255, 255, 255, 0.04)",
    color: "#a3a3a3",
    font: "12px/1.3 Inter, ui-sans-serif, system-ui, sans-serif",
  });
  popup.querySelector("[data-editor-actions]")?.insertAdjacentElement("beforebegin", destinationLine);
  renderBoardActions(container);
};

// After the annotation exists (and was enriched), it becomes a pedido on the workspace's board; "now" and "queue"
// also hand it to Claude through the board. The annotation keeps a note of its pedido and is not offered again.
export const sendAnnotationToBoard = async (annotation: AgentationAnnotation, mode: BoardMode) => {
  try {
    const freshAnnotation = (await updateAnnotationAttributes(annotation, {})) as AgentationAnnotation;
    const comment = (freshAnnotation.comment ?? "").trim();
    const title = comment.split("\n")[0].slice(0, BOARD_TITLE_MAX_CHARS) || "Anotación de la página";
    const response = await fetch(`${WORKSPACES_URL}/api/lens/pedidos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agent: readSavedDestination(),
        origin: window.location.origin,
        title,
        detail: formatAnnotationOutput(freshAnnotation, readDetailLevel()),
        mode,
      }),
      signal: AbortSignal.timeout(WORKSPACES_REQUEST_TIMEOUT_MS * 4),
    });
    if (!response.ok) throw new Error(`Workspaces ${response.status}`);
    const created: { pedido: { number: number } } = await response.json();
    await updateAnnotationAttributes(annotation, { [BOARD_ATTRIBUTE]: `#${created.pedido.number}` }).catch(() => null);
    playEventSound("sent");
    void refreshWorkspaceLens();
  } catch {
    playEventSound("error");
  }
};
