import {
  WORKSPACES_UI_URL,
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

// «Va a / Lo hace» (mockup agentation-destino, variante D): a qué workspace va el pedido y quién lo hace.
type DelegateKind = "claude" | "agent" | "team";
interface DestinationWorkspace {
  id: string;
  name: string;
  color: string;
  state: "free" | "working" | "approval";
  match: boolean;
}
interface DestinationAgent {
  number: number;
  label: string;
  state: "free" | "working";
  /** El personaje del agente en la oficina de Workspaces: un sprite clásico (número) o un personaje de Gather. */
  who?: number | string;
}
interface Destinations {
  matchId: string | null;
  chosenId: string | null;
  workspaces: Array<DestinationWorkspace>;
  team: Array<DestinationAgent>;
}
let destinations: Destinations | null = null;
let chosenWorkspaceId: string | null = null;
let delegate: { kind: DelegateKind; number: number | null } = { kind: "claude", number: null };
let isPickerOpen = false;

const STATE_COLORS = { free: "#3dd68c", working: "#3b9eff", approval: "#f5a524" } as const;
const STATE_LABELS = { free: "libre", working: "trabajando", approval: "espera permiso" } as const;
const AGENT_TINTS = ["#f2c9a0", "#e8b88c", "#d9a173", "#c99167"];
const escapeHtml = (text: string) => text.replace(/[<>&"]/g, (char) => `&#${char.charCodeAt(0)};`);

const loadDestinations = async (workspaceId: string | null) => {
  try {
    const query = new URLSearchParams({ origin: window.location.origin, agent: readSavedDestination() ?? "" });
    if (workspaceId) query.set("workspace", workspaceId);
    const response = await fetch(`${WORKSPACES_URL}/api/lens/destinations?${query}`, {
      signal: AbortSignal.timeout(WORKSPACES_REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) return;
    destinations = await response.json();
    chosenWorkspaceId = destinations?.chosenId ?? null;
    if (!destinations?.team.length && delegate.kind !== "claude") delegate = { kind: "claude", number: null };
  } catch {
    // Sin Workspaces queda la línea simple de siempre.
  }
};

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
  const destinationCard = container.closest("[data-annotation-popup]")?.querySelector<HTMLElement>("[data-board-destination]");
  if (destinationCard) renderDestinationCard(destinationCard, container);
};

const destinationCardHtml = () => {
  const fallback = describeDestination();
  const chosen = destinations?.workspaces.find((workspace) => workspace.id === chosenWorkspaceId);
  const name = chosen?.name ?? fallback?.name ?? "";
  const state = chosen?.state ?? (fallback?.isBusy ? "working" : "free");
  const dot = (color: string) => `<i style="width:7px;height:7px;border-radius:99px;background:${color};box-shadow:0 0 0 3px ${color}22;flex:none"></i>`;
  const tag = (text: string) => `<span style="display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:6px;background:#3dd68c1f;color:#7ee2b8;font-size:10.5px;font-weight:700">${text}</span>`;
  const canPick = (destinations?.workspaces.length ?? 0) > 1;
  const head = `<div style="display:flex;align-items:center;gap:8px;white-space:nowrap">${dot(STATE_COLORS[state])}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis">Va a <b style="color:#fff">${escapeHtml(name)}</b> <span style="color:#8b8f98">· ${STATE_LABELS[state]}</span></span>${chosen?.match ? tag("coincide") : ""}${canPick ? `<button type="button" data-dest-toggle aria-label="Cambiar workspace" style="margin-left:auto;width:22px;height:22px;border:0;border-radius:6px;background:${isPickerOpen ? "rgba(255,255,255,0.1)" : "transparent"};color:#8cc2ff;cursor:pointer;display:grid;place-items:center"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="${isPickerOpen ? "m18 15-6-6-6 6" : "m6 9 6 6 6-6"}"/></svg></button>` : ""}</div>`;
  const picker = isPickerOpen && destinations
    ? `<div style="display:grid;gap:2px;margin:-2px -4px 0;max-height:166px;overflow-y:auto">${[...destinations.workspaces]
        .sort((first, second) => Number(second.match) - Number(first.match))
        .map((workspace) => `<button type="button" data-dest-workspace="${escapeHtml(workspace.id)}" style="display:flex;align-items:center;gap:8px;height:30px;padding:0 8px;border:0;border-radius:8px;background:${workspace.id === chosenWorkspaceId ? "rgba(255,255,255,0.07)" : "transparent"};color:#e7e7ea;font:12px/1 Inter,system-ui,sans-serif;cursor:pointer;text-align:left;white-space:nowrap">${dot(STATE_COLORS[workspace.state])}${escapeHtml(workspace.name)} <span style="color:#8b8f98">· ${STATE_LABELS[workspace.state]}</span>${workspace.match ? `<span style="margin-left:auto">${tag("coincide")}</span>` : ""}</button>`)
        .join("")}</div>`
    : "";
  const team = destinations?.team ?? [];
  // Avatares como el grupo de reui (c-avatar-18): círculos encimados con anillo del fondo, la cara del personaje de
  // la oficina de Workspaces recortada del sprite y un punto de estado. Elegido, anillo azul y adelante.
  const AVATAR_PX = 26;
  const faceOf = (agent: DestinationAgent) => {
    const who = agent.who ?? agent.number;
    if (typeof who === "string" && who.startsWith("avatars/")) {
      return { url: `${WORKSPACES_UI_URL}/gather/${who.split("/").map(encodeURIComponent).join("/")}`, cols: 16 };
    }
    const classic = typeof who === "number" ? who : agent.number;
    return { url: `${WORKSPACES_UI_URL}/team/office/av-a${((classic - 1) % 4) + 1}.png`, cols: 1 };
  };
  const face = (agent: DestinationAgent, index: number, isPicked: boolean, isSelectable: boolean) => {
    const tag = isSelectable ? "button" : "span";
    const attrs = isSelectable ? ` type="button" data-dest-agent="${agent.number}"` : "";
    const { url, cols } = faceOf(agent);
    const sheet = AVATAR_PX * 2;
    return `<${tag}${attrs} title="${escapeHtml(agent.label)} · ${STATE_LABELS[agent.state]}" style="position:relative;display:inline-block;flex:none;width:${AVATAR_PX}px;height:${AVATAR_PX}px;margin:0 0 0 ${index ? (isSelectable ? 6 : -5) : 0}px;padding:0;border:0;border-radius:999px;background-color:#2a2a2e;background-image:url('${url}');background-size:${sheet * cols}px ${sheet}px;background-position:-${AVATAR_PX / 2}px -${Math.round(AVATAR_PX / 9)}px;background-repeat:no-repeat;image-rendering:pixelated;box-shadow:0 0 0 2px #232327${isPicked ? ", 0 0 0 4px #2f8cff" : ""};z-index:${isPicked ? 20 : 10 - index};cursor:${isSelectable ? "pointer" : "default"};opacity:${isSelectable && !isPicked ? 0.75 : 1};transition:opacity 150ms ease, box-shadow 150ms ease, transform 150ms ease"><i style="position:absolute;right:-1px;bottom:-1px;width:8px;height:8px;border-radius:999px;background:${STATE_COLORS[agent.state]};box-shadow:0 0 0 2px #232327"></i></${tag}>`;
  };
  const who = team.length
    ? `<div style="height:1px;background:rgba(255,255,255,0.06)"></div>
       <div style="display:flex;align-items:center;gap:8px"><span style="color:#8b8f98">Lo hace</span><span style="margin-left:auto;display:flex;align-items:center;padding-left:4px">${team.map((agent, index) => face(agent, index, delegate.kind === "agent" && delegate.number === agent.number, delegate.kind === "agent")).join("")}</span></div>
       <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px;padding:3px;border-radius:10px;background:#141416">${(
         [
           ["claude", "Claude"],
           ["agent", "Un agente"],
           ["team", "Equipo"],
         ] as const
       )
         .map(([kind, label]) => `<button type="button" data-dest-delegate="${kind}" style="display:flex;align-items:center;justify-content:center;height:28px;margin:0;padding:0 4px;border:0;border-radius:8px;background:${delegate.kind === kind ? "#2f2f35" : "transparent"};box-shadow:${delegate.kind === kind ? "0 1px 2px rgba(0,0,0,0.4)" : "none"};color:${delegate.kind === kind ? "#fff" : "#8b8f98"};font:600 12px/1 Inter,system-ui,sans-serif;text-align:center;white-space:nowrap;cursor:pointer">${label}</button>`)
         .join("")}</div>`
    : "";
  return head + picker + who;
};

const renderDestinationCard = (card: HTMLElement, container: HTMLElement) => {
  const html = destinationCardHtml();
  // Runs from Agentation's MutationObserver too: writing only when it changes keeps it from feeding itself.
  if (card.dataset.renderedHtml === html) return;
  card.dataset.renderedHtml = html;
  card.innerHTML = html;
  const rerender = () => renderDestinationCard(card, container);
  card.querySelector("[data-dest-toggle]")?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    isPickerOpen = !isPickerOpen;
    rerender();
  });
  for (const button of Array.from(card.querySelectorAll<HTMLElement>("[data-dest-workspace]"))) {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      chosenWorkspaceId = button.dataset.destWorkspace ?? null;
      isPickerOpen = false;
      delegate = { kind: "claude", number: null };
      void loadDestinations(chosenWorkspaceId).then(rerender);
      rerender();
    });
  }
  for (const button of Array.from(card.querySelectorAll<HTMLElement>("[data-dest-delegate]"))) {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const kind = button.dataset.destDelegate as DelegateKind;
      const firstFree = destinations?.team.find((agent) => agent.state === "free") ?? destinations?.team[0];
      delegate = { kind, number: kind === "agent" ? (delegate.number ?? firstFree?.number ?? null) : null };
      rerender();
    });
  }
  for (const button of Array.from(card.querySelectorAll<HTMLElement>("[data-dest-agent]"))) {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      delegate = { kind: "agent", number: Number(button.dataset.destAgent) || null };
      rerender();
    });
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
    // Ancho del popup y nunca más: sin esto, el encabezado (sin saltos de línea) estiraba la tarjeta hacia afuera.
    boxSizing: "border-box",
    width: "100%",
    minWidth: "0",
    overflow: "hidden",
    display: "grid",
    // La columna del grid no puede crecer al ancho del encabezado sin saltos: se encoge y el nombre se corta con «…».
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "9px",
    margin: "8px 0 0",
    padding: "9px 10px",
    borderRadius: "11px",
    background: "rgba(255, 255, 255, 0.05)",
    color: "#c7c9ce",
    font: "12px/1.3 Inter, ui-sans-serif, system-ui, sans-serif",
  });
  popup.querySelector("[data-editor-actions]")?.insertAdjacentElement("beforebegin", destinationLine);
  isPickerOpen = false;
  delegate = { kind: "claude", number: null };
  renderBoardActions(container);
  void loadDestinations(null).then(() => renderBoardActions(container));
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
        workspaceId: chosenWorkspaceId,
        delegate,
        // Para que Workspaces la marque «En curso» al tomarla y «Resuelta» cuando termine quien la hizo.
        annotationId: annotation.id,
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
