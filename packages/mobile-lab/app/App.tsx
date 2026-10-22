import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, WheelEvent } from "react";
import { ANY_AGENT, AnnotationTray, isUnsent } from "./annotation-tray";
import { BoxModelDiagram } from "./box-model";
import type { CssProSnapshot, EditScope } from "../css-pro/types";
import { Icon } from "./icons";
import { CssProHost, loadCssPro } from "./css-pro-host";
import { TreeRow } from "./tree-row";
import type {
  ClaudeAgent,
  ConsoleEntry,
  DeviceOption,
  InspectorTab,
  LabMode,
  NetworkEntry,
  NetworkPreset,
  Notice,
  OverflowReport,
  PickedElement,
  QueuedAnnotation,
  TreeNode,
  Viewport,
} from "./types";

interface DraftAnnotation {
  element: PickedElement | null;
  comment: string;
}

const SETTINGS_STORAGE_KEY = "mobile-lab-settings-v1";
const MAX_LOG_ENTRIES = 500;
const BEZEL_PX = 12;
const EMBED_MODE = new URLSearchParams(location.search).get("embed");
const IS_EMBEDDED = EMBED_MODE !== null;
// "clean": only the page, driven from the Lens app through postMessage.
const IS_CLEAN = EMBED_MODE === "clean";
const FIT_DEBOUNCE_MS = 250;
const WINDOW_BAR_PX = 30;
const STAGE_PADDING_PX = 40;
const CAPTION_PX = 40;
const NOTICE_DURATION_MS = 3500;
const AGENTS_REFRESH_MS = 5000;
const STATUS_REFRESH_MS = 5000;
const CPU_RATES = [1, 2, 4, 6];
const TREE_DEFAULT_OPEN_DEPTH = 3;
const MAX_TREE_MATCHES = 200;
const POPOVER_WIDTH_PX = 330;
const POPOVER_HEIGHT_PX = 190;
const POPOVER_GAP_PX = 12;
const SKELETON_WIDTHS = [46, 60, 52, 38, 64, 44, 58];
const LENS_RECORD_BUTTON = "react-scan-record";
const LENS_RENDERS_BUTTON = "react-scan-play-pause";

const MODES: Array<{ id: LabMode; label: string; icon: string; shortcut: string }> = [
  { id: "navigate", label: "Navegar", icon: "mouse-cursor", shortcut: "N" },
  { id: "inspect", label: "Inspeccionar", icon: "scan", shortcut: "I" },
  { id: "annotate", label: "Anotar", icon: "comment", shortcut: "A" },
];

const collectOpenIds = (node: TreeNode, depth: number, openIds: Set<number>) => {
  if (depth >= TREE_DEFAULT_OPEN_DEPTH) return openIds;
  openIds.add(node.id);
  node.children.forEach((child) => collectOpenIds(child, depth + 1, openIds));
  return openIds;
};

const findPathToNode = (node: TreeNode, targetId: number): Array<number> | null => {
  if (node.id === targetId) return [node.id];
  for (const child of node.children) {
    const childPath = findPathToNode(child, targetId);
    if (childPath) return [node.id, ...childPath];
  }
  return null;
};

const findMatchingNodes = (node: TreeNode, query: string, matches: Array<TreeNode> = []) => {
  if (matches.length >= MAX_TREE_MATCHES) return matches;
  const haystack = `${node.component ?? ""} ${node.label} ${node.text}`.toLowerCase();
  if (haystack.includes(query)) matches.push(node);
  node.children.forEach((child) => findMatchingNodes(child, query, matches));
  return matches;
};

interface LabSettings {
  url: string;
  device: string;
  isLandscape: boolean;
  network: string;
  cpuRate: number;
  isTouch: boolean;
}

const DEFAULT_SETTINGS: LabSettings = {
  url: "http://localhost:4330",
  device: "iPhone 15",
  isLandscape: false,
  network: "none",
  cpuRate: 1,
  isTouch: false,
};

const readUrlFromQuery = () => new URLSearchParams(location.search).get("url");

const readSettings = (): LabSettings => {
  let savedSettings = {};
  try {
    savedSettings = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? "{}");
  } catch {}
  const queryUrl = readUrlFromQuery();
  return { ...DEFAULT_SETTINGS, ...savedSettings, ...(queryUrl ? { url: queryUrl } : {}) };
};

const saveSettings = (settings: LabSettings) => {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {}
};

const formatBytes = (bytes?: number) => {
  if (bytes === undefined) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} kB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const shortenUrl = (url: string) => {
  try {
    const parsedUrl = new URL(url);
    const lastSegment = parsedUrl.pathname.split("/").filter(Boolean).pop();
    return lastSegment ? `${lastSegment}${parsedUrl.search}` : parsedUrl.host;
  } catch {
    return url.slice(0, 60);
  }
};

const elementName = (element: PickedElement) => element.label ?? element.tag;

const composeComment = (item: QueuedAnnotation) =>
  item.cssChanges ? `${item.comment}\n\nCambios de CSS que probé en el mobile-lab:\n\`\`\`css\n${item.cssChanges}\n\`\`\`` : item.comment;

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement && (Boolean(target.closest("input, textarea, select")) || target.isContentEditable);

const KEY_NAMES = new Set([
  "Enter", "Backspace", "Tab", "Escape", "Delete", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown",
]);

const buildKeyCombo = (event: KeyboardEvent) => {
  const modifiers = [event.ctrlKey && "Control", event.altKey && "Alt", event.metaKey && "Meta", event.shiftKey && "Shift"].filter(Boolean);
  const keyName = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  return [...modifiers, keyName].join("+");
};

export const App = () => {
  const [settings, setSettings] = useState<LabSettings>(readSettings);
  const [urlDraft, setUrlDraft] = useState(settings.url);
  const [devices, setDevices] = useState<Array<DeviceOption>>([]);
  const [networkPresets, setNetworkPresets] = useState<Array<NetworkPreset>>([]);
  const [viewport, setViewport] = useState<Viewport | null>(null);
  const [hasFrame, setHasFrame] = useState(false);
  const frameImageRef = useRef<HTMLImageElement | null>(null);
  const [pageTitle, setPageTitle] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [mode, setMode] = useState<LabMode>("navigate");
  const mouseMoveFrameRef = useRef(0);
  const hoverFrameRef = useRef(0);
  const [labMode, setLabMode] = useState<"mobile" | "desktop">("mobile");
  const [labName, setLabName] = useState("mobile-lab");
  const bezelPx = labMode === "desktop" ? 0 : BEZEL_PX;
  // Inside the Lens app the lab is one panel among others, so the inspector starts folded to leave room for the page.
  const [isInspectorOpen, setIsInspectorOpen] = useState(!IS_EMBEDDED);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("styles");
  const [tree, setTree] = useState<TreeNode | null>(null);
  const [isTreeTruncated, setIsTreeTruncated] = useState(false);
  const [openNodeIds, setOpenNodeIds] = useState<Set<number>>(new Set());
  const [treeFilter, setTreeFilter] = useState("");
  const [consoleEntries, setConsoleEntries] = useState<Array<ConsoleEntry>>([]);
  const [networkEntries, setNetworkEntries] = useState<Array<NetworkEntry>>([]);
  const [logFilter, setLogFilter] = useState("");
  const [isErrorsOnly, setIsErrorsOnly] = useState(false);
  const [pickedElement, setPickedElement] = useState<PickedElement | null>(null);
  const [cssProSnapshot, setCssProSnapshot] = useState<CssProSnapshot | null>(null);
  const pendingCssEditsRef = useRef(new Map<string, { value: string; scope: EditScope }>());
  const isCssEditInFlightRef = useRef(false);
  const [overflowReport, setOverflowReport] = useState<OverflowReport | null>(null);
  const [isOverflowOpen, setIsOverflowOpen] = useState(false);
  const [agents, setAgents] = useState<Array<ClaudeAgent>>([]);
  const [isAgentationAvailable, setIsAgentationAvailable] = useState(true);
  const [agentName, setAgentName] = useState(ANY_AGENT);
  const [queue, setQueue] = useState<Array<QueuedAnnotation>>([]);
  const [selectedQueueId, setSelectedQueueId] = useState<number | null>(null);
  const [draftAnnotation, setDraftAnnotation] = useState<DraftAnnotation | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [areMarkersHidden, setAreMarkersHidden] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [notices, setNotices] = useState<Array<Notice>>([]);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });

  const socketRef = useRef<WebSocket | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const screenRef = useRef<HTMLDivElement | null>(null);
  const isPointerDownRef = useRef(false);
  const logCounterRef = useRef(0);
  const queueCounterRef = useRef(0);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const inspectorTabRef = useRef(inspectorTab);
  inspectorTabRef.current = inspectorTab;
  const treeBodyRef = useRef<HTMLDivElement | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const sendMessage = (message: Record<string, unknown>) => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };

  const pushNotice = (level: Notice["level"], text: string) => {
    const id = ++logCounterRef.current;
    setNotices((current) => [...current, { id, level, text }]);
    window.setTimeout(() => setNotices((current) => current.filter((notice) => notice.id !== id)), NOTICE_DURATION_MS);
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(
      () => pushNotice("info", label),
      () => pushNotice("error", "No se pudo copiar"),
    );
  };

  const updateSettings = (partialSettings: Partial<LabSettings>) => {
    const nextSettings = { ...settingsRef.current, ...partialSettings };
    setSettings(nextSettings);
    saveSettings(nextSettings);
    return nextSettings;
  };

  const resetPageState = () => {
    setPickedElement(null);
    setOverflowReport(null);
    setIsOverflowOpen(false);
    setDraftAnnotation(null);
    setCssProSnapshot(null);
    setTree(null);
  };

  useEffect(() => {
    let isDisposed = false;
    let reconnectTimer = 0;

    const connect = () => {
      const socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/lab`);
      socketRef.current = socket;

      socket.onopen = () => {
        setIsConnected(true);
        socket.send(JSON.stringify({ type: "open", ...settingsRef.current }));
        socket.send(JSON.stringify({ type: "agents" }));
      };

      socket.onclose = () => {
        setIsConnected(false);
        if (!isDisposed) reconnectTimer = window.setTimeout(connect, 1500);
      };

      socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        switch (message.type) {
          case "init":
            setLabMode(message.mode === "desktop" ? "desktop" : "mobile");
            setLabName(message.name ?? "mobile-lab");
            document.title = message.name ?? "mobile-lab";
            setDevices(message.devices);
            setNetworkPresets(message.networkPresets);
            break;
          case "viewport":
            // The server falls back to its default when the saved device does not exist in this lab.
            if (message.device !== settingsRef.current.device) updateSettings({ device: message.device });
            setViewport(message);
            setHasFrame(false);
            break;
          // Frames go straight to the <img>: a React render per frame also re-rendered the inspector and CSS Pro.
          case "frame":
            if (frameImageRef.current) frameImageRef.current.src = `data:image/jpeg;base64,${message.data}`;
            setHasFrame(true);
            break;
          case "state":
            setPageTitle(message.title);
            if (message.url && message.url !== "about:blank") {
              setUrlDraft(message.url);
              updateSettings({ url: message.url });
            }
            break;
          case "console":
            setConsoleEntries((current) =>
              [...current, { id: ++logCounterRef.current, level: message.level, text: message.text, source: message.source }].slice(-MAX_LOG_ENTRIES),
            );
            break;
          case "request":
            setNetworkEntries((current) =>
              [...current, { id: message.id, method: message.method, url: message.url, resourceType: message.resourceType }].slice(-MAX_LOG_ENTRIES),
            );
            break;
          case "response":
            setNetworkEntries((current) =>
              current.map((entry) =>
                entry.id === message.id
                  ? { ...entry, status: message.status, size: message.size, duration: message.duration, failure: message.failure }
                  : entry,
              ),
            );
            break;
          case "picked": {
            const element: PickedElement | null = message.element;
            setPickedElement(element);
            if (!element) setCssProSnapshot(null);
            if (!element || message.source === "tree") break;
            if (modeRef.current === "annotate") setDraftAnnotation({ element, comment: "" });
            if (inspectorTabRef.current === "console" || inspectorTabRef.current === "network") setInspectorTab("styles");
            if (inspectorTabRef.current === "tree") socket.send(JSON.stringify({ type: "tree" }));
            break;
          }
          case "cssPro":
            setCssProSnapshot(message.snapshot);
            isCssEditInFlightRef.current = false;
            flushCssEditsRef.current();
            break;
          case "tree":
            setTree(message.tree?.root ?? null);
            setIsTreeTruncated(Boolean(message.tree?.isTruncated));
            setOpenNodeIds((current) =>
              current.size || !message.tree ? current : collectOpenIds(message.tree.root, 0, new Set()),
            );
            break;
          case "overflow":
            setOverflowReport(message.report);
            setIsOverflowOpen(true);
            break;
          case "agents":
            setAgents(message.agents);
            setIsAgentationAvailable(message.isAvailable);
            break;
          case "screenshot": {
            const link = document.createElement("a");
            link.href = message.dataUrl;
            link.download = message.path.split("/").pop();
            link.click();
            pushNotice("info", `Captura guardada en ${message.path}`);
            break;
          }
          case "annotated":
            setQueue((current) =>
              current.map((item) =>
                item.id === message.queueId
                  ? message.ok
                    ? { ...item, state: "pending", annotationId: message.annotationId, sessionId: message.sessionId }
                    : { ...item, state: "error" }
                  : item,
              ),
            );
            if (message.ok) setSendError(null);
            else {
              setSendError(message.error);
              socket.send(JSON.stringify({ type: "agents" }));
            }
            break;
          case "annotationStatus":
            setQueue((current) =>
              current.map((item) => {
                const status = item.annotationId ? message.statuses[item.annotationId] : undefined;
                return status && status !== item.state ? { ...item, state: status } : item;
              }),
            );
            break;
          case "notice":
            pushNotice(message.level, message.text);
            break;
        }
      };
    };

    connect();
    return () => {
      isDisposed = true;
      window.clearTimeout(reconnectTimer);
      socketRef.current?.close();
    };
  }, []);

  useEffect(() => {
    const idleId = window.requestIdleCallback(() => void loadCssPro());
    return () => window.cancelIdleCallback(idleId);
  }, []);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(([entry]) => {
      setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (inspectorTab === "tree") sendMessage({ type: "tree" });
  }, [inspectorTab]);

  const hasQueue = queue.length > 0;
  useEffect(() => {
    if (mode !== "annotate" && !hasQueue) return;
    sendMessage({ type: "agents" });
    const agentsTimer = window.setInterval(() => sendMessage({ type: "agents" }), AGENTS_REFRESH_MS);
    return () => window.clearInterval(agentsTimer);
  }, [mode, hasQueue]);

  const trackedReferences = queue
    .filter((item) => item.annotationId && item.sessionId && item.state !== "resolved" && item.state !== "dismissed")
    .map((item) => ({ id: item.annotationId, sessionId: item.sessionId }));
  const trackedKey = trackedReferences.map((reference) => reference.id).join(",");
  useEffect(() => {
    if (!trackedKey) return;
    const statusTimer = window.setInterval(() => sendMessage({ type: "annotationStatus", references: trackedReferences }), STATUS_REFRESH_MS);
    return () => window.clearInterval(statusTimer);
  }, [trackedKey]);

  const draftNodeId = draftAnnotation?.element?.nodeId ?? null;
  const markers = areMarkersHidden
    ? []
    : [
        ...queue.map((item) => ({
          nodeId: item.element?.nodeId ?? null,
          number: item.number,
          state: item.state,
          isSelected: item.id === selectedQueueId,
        })),
        ...(draftNodeId !== null ? [{ nodeId: draftNodeId, number: queueCounterRef.current + 1, state: "draft", isSelected: true }] : []),
      ];
  const markersKey = JSON.stringify(markers);
  useEffect(() => {
    sendMessage({ type: "markers", markers });
  }, [markersKey]);

  const selectedNodeId = pickedElement?.nodeId ?? null;

  useEffect(() => {
    if (!tree || selectedNodeId === null) return;
    const pathToNode = findPathToNode(tree, selectedNodeId);
    if (!pathToNode) return;
    setOpenNodeIds((current) => {
      const ancestorIds = pathToNode.slice(0, -1);
      if (ancestorIds.every((ancestorId) => current.has(ancestorId))) return current;
      return new Set([...current, ...ancestorIds]);
    });
    requestAnimationFrame(() => {
      treeBodyRef.current?.querySelector(`[data-node-id="${selectedNodeId}"]`)?.scrollIntoView({ block: "nearest" });
    });
  }, [tree, selectedNodeId]);

  const toggleNode = (nodeId: number) => {
    setOpenNodeIds((current) => {
      const next = new Set(current);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  };

  const selectNode = (nodeId: number) => sendMessage({ type: "selectNode", nodeId });
  const highlightNode = (nodeId: number) => sendMessage({ type: "highlightNode", nodeId });
  const restoreHighlight = () => {
    if (selectedNodeId !== null) highlightNode(selectedNodeId);
    else sendMessage({ type: "clearMarks" });
  };

  const changeMode = (nextMode: LabMode) => {
    setMode(nextMode);
    setIsMoreOpen(false);
    if (nextMode === "navigate") setDraftAnnotation(null);
  };

  const toggleTouch = () => updateSettings({ isTouch: !settingsRef.current.isTouch });

  useEffect(() => {
    if (!IS_CLEAN || labMode !== "desktop" || !isConnected || !stageSize.width) return;
    const timeoutId = window.setTimeout(() => {
      sendMessage({ type: "fitViewport", width: stageSize.width, height: stageSize.height });
    }, FIT_DEBOUNCE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [stageSize.width, stageSize.height, labMode, isConnected, viewport?.device]);

  useEffect(() => {
    if (!IS_EMBEDDED) return;
    const handleCommand = (event: MessageEvent) => {
      const command = event.data;
      if (command?.source !== "lens-app") return;
      if (command.type === "lens") sendMessage({ type: "lens", buttonId: command.buttonId });
      if (command.type === "reload") sendMessage({ type: "reload" });
      if (command.type === "inspector") setIsInspectorOpen((isOpen) => command.isOpen ?? !isOpen);
      if (command.type === "pointerMode") {
        if (command.mode === "inspect") setMode("inspect");
        else {
          setMode("navigate");
          updateSettings({ isTouch: command.mode === "touch" });
        }
      }
      if (command.type === "device") changeDevice(command.name, false);
    };
    window.addEventListener("message", handleCommand);
    return () => window.removeEventListener("message", handleCommand);
  }, []);

  useEffect(() => {
    const handleShortcut = (event: globalThis.KeyboardEvent) => {
      // The CSS Pro panel lives in a shadow root, so the real target is the first node of the composed path.
      const typingTarget = event.composedPath()[0] ?? event.target;
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(typingTarget)) return;
      const key = event.key.toLowerCase();
      if (key === "escape") {
        if (draftAnnotation) setDraftAnnotation(null);
        else if (isMoreOpen || isOverflowOpen) {
          setIsMoreOpen(false);
          setIsOverflowOpen(false);
        } else changeMode("navigate");
        return;
      }
      const shortcutMode = MODES.find((modeOption) => modeOption.shortcut.toLowerCase() === key);
      if (shortcutMode) changeMode(shortcutMode.id);
      if (key === "t") toggleTouch();
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  });

  const normalizedTreeFilter = treeFilter.trim().toLowerCase();
  const treeMatches = tree && normalizedTreeFilter ? findMatchingNodes(tree, normalizedTreeFilter) : [];

  const screenScale = useMemo(() => {
    if (!viewport || !stageSize.width) return 1;
    if (IS_CLEAN && labMode === "desktop") return 1;
    const windowBarPx = labMode === "desktop" ? WINDOW_BAR_PX : 0;
    const availableWidth = stageSize.width - STAGE_PADDING_PX * 2 - bezelPx * 2;
    const availableHeight = stageSize.height - STAGE_PADDING_PX * 2 - bezelPx * 2 - CAPTION_PX - windowBarPx;
    return Math.min(1, availableWidth / viewport.width, availableHeight / viewport.height);
  }, [viewport, stageSize, labMode, bezelPx]);

  const toViewportPoint = (clientX: number, clientY: number) => {
    const screen = screenRef.current;
    if (!screen || !viewport) return null;
    const rect = screen.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * viewport.width,
      y: ((clientY - rect.top) / rect.height) * viewport.height,
    };
  };

  const isPicking = mode !== "navigate";

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const point = toViewportPoint(event.clientX, event.clientY);
    if (!point) return;
    event.currentTarget.focus();
    setIsMoreOpen(false);
    if (isPicking) {
      sendMessage({ type: "pick", ...point });
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    isPointerDownRef.current = true;
    if (!settings.isTouch) {
      sendMessage({ type: "mouse", phase: "down", ...point });
      return;
    }
    sendMessage({ type: "touch", phase: "start", ...point });
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const { clientX, clientY } = event;
    if (isPicking) {
      if (hoverFrameRef.current) return;
      hoverFrameRef.current = requestAnimationFrame(() => {
        hoverFrameRef.current = 0;
        const point = toViewportPoint(clientX, clientY);
        if (point) sendMessage({ type: "hoverAt", ...point });
      });
      return;
    }
    if (!settings.isTouch) {
      // Hover matters with a mouse, so moves go out even without a button pressed, one per frame.
      if (mouseMoveFrameRef.current) return;
      mouseMoveFrameRef.current = requestAnimationFrame(() => {
        mouseMoveFrameRef.current = 0;
        const point = toViewportPoint(clientX, clientY);
        if (point) sendMessage({ type: "mouse", phase: "move", isDragging: isPointerDownRef.current, ...point });
      });
      return;
    }
    if (!isPointerDownRef.current) return;
    const point = toViewportPoint(clientX, clientY);
    if (point) sendMessage({ type: "touch", phase: "move", ...point });
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;
    if (!settings.isTouch) {
      const point = toViewportPoint(event.clientX, event.clientY);
      if (point) sendMessage({ type: "mouse", phase: "up", ...point });
      return;
    }
    sendMessage({ type: "touch", phase: "end" });
  };

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    const point = toViewportPoint(event.clientX, event.clientY);
    if (point) sendMessage({ type: "wheel", ...point, deltaX: event.deltaX, deltaY: event.deltaY });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const hasShortcutModifier = event.ctrlKey || event.metaKey || event.altKey;
    if (hasShortcutModifier && ["v", "c", "x"].includes(event.key.toLowerCase())) return;
    event.preventDefault();
    if (event.key.length === 1 && !hasShortcutModifier) {
      sendMessage({ type: "text", text: event.key });
    } else if (KEY_NAMES.has(event.key) || hasShortcutModifier) {
      sendMessage({ type: "key", key: buildKeyCombo(event) });
    }
  };

  const changeDevice = (deviceName: string, isLandscape: boolean) => {
    const nextSettings = updateSettings({ device: deviceName, isLandscape });
    resetPageState();
    sendMessage({ type: "setDevice", device: nextSettings.device, isLandscape: nextSettings.isLandscape });
  };

  const changeThrottle = (partialSettings: Pick<Partial<LabSettings>, "network" | "cpuRate">) => {
    const nextSettings = updateSettings(partialSettings);
    sendMessage({ type: "throttle", network: nextSettings.network, cpuRate: nextSettings.cpuRate });
  };

  const submitUrl = () => {
    resetPageState();
    sendMessage({ type: "navigate", url: urlDraft });
  };

  const clearMarks = () => {
    setOverflowReport(null);
    setIsOverflowOpen(false);
    setPickedElement(null);
    sendMessage({ type: "clearMarks" });
  };

  const sendCssPro = (action: string, payload: Record<string, unknown> = {}) => {
    if (cssProSnapshot) sendMessage({ type: "cssPro", action, nodeId: cssProSnapshot.nodeId, ...payload });
  };

  // Dragging a value fires an edit per frame; only the latest one per property goes out while the page is busy.
  const flushCssEdits = () => {
    const pendingEdits = pendingCssEditsRef.current;
    if (isCssEditInFlightRef.current || !pendingEdits.size) return;
    const [property, pendingEdit] = pendingEdits.entries().next().value!;
    pendingEdits.delete(property);
    isCssEditInFlightRef.current = true;
    sendCssPro("edit", { property, value: pendingEdit.value, scope: pendingEdit.scope });
  };
  const flushCssEditsRef = useRef(flushCssEdits);
  flushCssEditsRef.current = flushCssEdits;

  const editCss = (property: string, value: string, scope: EditScope) => {
    pendingCssEditsRef.current.set(property, { value, scope });
    flushCssEdits();
  };

  const openAnnotation = (element: PickedElement | null) => {
    setDraftAnnotation({ element, comment: "" });
    if (element) setMode("annotate");
  };

  const addToQueue = () => {
    if (!draftAnnotation?.comment.trim()) return;
    const element = draftAnnotation.element;
    const number = ++queueCounterRef.current;
    const item: QueuedAnnotation = {
      id: number,
      number,
      comment: draftAnnotation.comment.trim(),
      element,
      cssChanges: element && cssProSnapshot?.nodeId === element.nodeId ? cssProSnapshot.elementEditsCss : "",
      state: "draft",
    };
    setQueue((current) => [...current, item]);
    setDraftAnnotation(null);
  };

  const sendQueue = () => {
    const pendingItems = queue.filter(isUnsent);
    if (!pendingItems.length) return;
    setQueue((current) => current.map((item) => (isUnsent(item) ? { ...item, state: "sending" } : item)));
    pendingItems.forEach((item) =>
      sendMessage({ type: "annotate", queueId: item.id, comment: composeComment(item), agent: agentName, element: item.element }),
    );
  };

  const selectQueueItem = (item: QueuedAnnotation) => {
    setSelectedQueueId((currentId) => (currentId === item.id ? null : item.id));
    if (item.element) selectNode(item.element.nodeId);
  };

  const removeQueueItem = (item: QueuedAnnotation) => {
    setQueue((current) => current.filter((queued) => queued.id !== item.id));
    if (selectedQueueId === item.id) setSelectedQueueId(null);
  };

  const normalizedFilter = logFilter.trim().toLowerCase();
  const visibleConsole = consoleEntries.filter(
    (entry) => (!isErrorsOnly || entry.level === "error") && (!normalizedFilter || entry.text.toLowerCase().includes(normalizedFilter)),
  );
  const visibleNetwork = networkEntries.filter(
    (entry) =>
      (!isErrorsOnly || entry.failure || (entry.status ?? 0) >= 400) &&
      (!normalizedFilter || entry.url.toLowerCase().includes(normalizedFilter)),
  );
  const consoleErrorCount = consoleEntries.filter((entry) => entry.level === "error").length;
  const networkErrorCount = networkEntries.filter((entry) => entry.failure || (entry.status ?? 0) >= 400).length;
  const deviceGroups = devices.reduce<Record<string, Array<DeviceOption>>>((groups, device) => {
    (groups[device.group] ??= []).push(device);
    return groups;
  }, {});
  const unsentCount = queue.filter(isUnsent).length;
  const offenderCount = overflowReport?.offenders.length ?? 0;

  const inspectorTabs: Array<{ id: InspectorTab; label: string; count?: number; hasAlert?: boolean }> = [
    { id: "styles", label: "Estilos" },
    { id: "box", label: "Box" },
    { id: "tree", label: "Árbol" },
    { id: "console", label: "Consola", count: consoleEntries.length, hasAlert: consoleErrorCount > 0 },
    { id: "network", label: "Red", count: networkEntries.length, hasAlert: networkErrorCount > 0 },
  ];

  const lensAction = (buttonId: string) => {
    setIsMoreOpen(false);
    sendMessage({ type: "lens", buttonId });
  };

  const findPopoverPosition = () => {
    const stage = stageRef.current;
    const screen = screenRef.current;
    if (!stage || !screen || !viewport) return { left: 0, top: 0 };
    const stageRect = stage.getBoundingClientRect();
    const screenRect = screen.getBoundingClientRect();
    const scale = screenRect.width / viewport.width;
    const elementRect = draftAnnotation?.element?.rect;
    const anchorLeft = screenRect.left - stageRect.left + (elementRect ? elementRect.left * scale : screenRect.width / 2 - POPOVER_WIDTH_PX / 2);
    const anchorTop = screenRect.top - stageRect.top + (elementRect ? (elementRect.top + elementRect.height) * scale : screenRect.height / 2);
    const elementTop = screenRect.top - stageRect.top + (elementRect ? elementRect.top * scale : screenRect.height / 2);
    const fitsBelow = anchorTop + POPOVER_GAP_PX + POPOVER_HEIGHT_PX < stageRect.height;
    return {
      left: Math.min(Math.max(POPOVER_GAP_PX, anchorLeft), stageRect.width - POPOVER_WIDTH_PX - POPOVER_GAP_PX),
      top: fitsBelow ? anchorTop + POPOVER_GAP_PX : Math.max(POPOVER_GAP_PX, elementTop - POPOVER_HEIGHT_PX - POPOVER_GAP_PX),
    };
  };

  const renderEmptyInspector = () => (
    <div className="insp-empty">
      <BoxModelDiagram box={null} />
      <div className="insp-empty-copy">
        <span className="strong">Toca un elemento</span>
        <span className="muted">Activa Inspeccionar y toca algo en el teléfono para ver su caja y editar su CSS.</span>
        <button type="button" className="btn sm" onClick={() => changeMode("inspect")}>
          <Icon name="scan" size={14} />
          Inspeccionar
          <span className="kbd">I</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className={IS_CLEAN ? "lab is-clean" : "lab"}>
      <header className="topbar">
        <div className="brand" style={{ display: IS_EMBEDDED ? "none" : undefined }}>
          <span className={isConnected ? "dot" : "dot is-off"} />
          {labName}
        </div>

        <div className="button-group">
          <button type="button" className="icon-button" aria-label="Atrás" title="Atrás" onClick={() => sendMessage({ type: "back" })}>
            <Icon name="arrow-left" size={16} />
          </button>
          <button type="button" className="icon-button" aria-label="Adelante" title="Adelante" onClick={() => sendMessage({ type: "forward" })}>
            <Icon name="arrow-right3" size={16} />
          </button>
          <button type="button" className="icon-button" aria-label="Recargar" title="Recargar" onClick={() => sendMessage({ type: "reload" })}>
            <Icon name="refresh" size={16} />
          </button>
        </div>

        <form
          className="url-field"
          onSubmit={(event) => {
            event.preventDefault();
            submitUrl();
          }}
        >
          <input
            value={urlDraft}
            onChange={(event) => setUrlDraft(event.target.value)}
            placeholder="localhost:3000 o https://…"
            spellCheck={false}
            aria-label="Dirección"
          />
          <span className="kbd">Enter</span>
        </form>

        <label className="select-field">
          <Icon name="mobile" size={14} />
          <select value={settings.device} onChange={(event) => changeDevice(event.target.value, settings.isLandscape)} aria-label="Dispositivo">
            {Object.entries(deviceGroups).map(([group, groupDevices]) => (
              <optgroup key={group} label={group}>
                {groupDevices.map((device) => (
                  <option key={device.name} value={device.name}>
                    {device.name} · {device.width}×{device.height}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <Icon name="chevron" size={11} />
        </label>

        <button
          type="button"
          className={settings.isLandscape ? "icon-button is-active" : "icon-button"}
          aria-label="Rotar"
          title="Rotar"
          onClick={() => changeDevice(settings.device, !settings.isLandscape)}
        >
          <Icon name="rotate-left" size={16} />
        </button>

        <label className={settings.network === "none" ? "select-field" : "select-field is-throttled"} title="Red: limitarla hace todo más lento">
          <span className="select-label">Red</span>
          <select value={settings.network} onChange={(event) => changeThrottle({ network: event.target.value })}>
            {networkPresets.map((preset) => (
              <option key={preset.key} value={preset.key}>
                {preset.label}
              </option>
            ))}
          </select>
          <Icon name="chevron" size={11} />
        </label>

        <label className={settings.cpuRate === 1 ? "select-field" : "select-field is-throttled"} title="CPU: frenarla hace todo más lento, también inspeccionar y editar">
          <span className="select-label">CPU</span>
          <select value={settings.cpuRate} onChange={(event) => changeThrottle({ cpuRate: Number(event.target.value) })}>
            {CPU_RATES.map((rate) => (
              <option key={rate} value={rate}>
                {rate === 1 ? "Normal" : `${rate}× lenta`}
              </option>
            ))}
          </select>
          <Icon name="chevron" size={11} />
        </label>
      </header>

      <main className={isInspectorOpen ? "workspace" : "workspace is-folded"}>
        <nav className="rail" aria-label="Modos">
          {MODES.map((modeOption) => (
            <button
              key={modeOption.id}
              type="button"
              className={mode === modeOption.id ? "rail-button is-active" : "rail-button"}
              aria-label={modeOption.label}
              aria-pressed={mode === modeOption.id}
              onClick={() => changeMode(modeOption.id)}
            >
              <Icon name={modeOption.id === "navigate" && settings.isTouch ? "touch-finger" : modeOption.icon} size={18} />
              {modeOption.id === "annotate" && unsentCount > 0 && <span className="rail-badge">{unsentCount}</span>}
              <span className="rail-tip" aria-hidden="true">
                {modeOption.label}
                <span className="kbd">{modeOption.shortcut}</span>
              </span>
            </button>
          ))}
          <span className="rail-divider" />
          <button type="button" className="rail-button" aria-label="Captura" onClick={() => sendMessage({ type: "screenshot" })}>
            <Icon name="camera" size={18} />
            <span className="rail-tip" aria-hidden="true">
              Captura
            </span>
          </button>
          <span className="rail-spacer" />
          <button
            type="button"
            className={isMoreOpen ? "rail-button is-active" : "rail-button"}
            aria-label="Más"
            aria-expanded={isMoreOpen}
            onClick={() => setIsMoreOpen((isOpen) => !isOpen)}
          >
            <Icon name="more" size={18} />
            {!isMoreOpen && (
              <span className="rail-tip" aria-hidden="true">
                Más
              </span>
            )}
          </button>
        </nav>

        <section className="stage" ref={stageRef}>
          {viewport && (
            <div className={labMode === "desktop" ? "device is-desktop" : "device"}>
              <div className="device-frame" style={{ padding: bezelPx }}>
                {labMode === "desktop" && (
                  <div className="window-bar" style={{ height: WINDOW_BAR_PX }}>
                    <span className="window-dots" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="window-url">{settings.url}</span>
                  </div>
                )}
                <div
                  ref={screenRef}
                  className={`screen is-${isPicking ? "inspecting" : settings.isTouch ? "touch" : "mouse"}`}
                  style={{ width: viewport.width * screenScale, height: viewport.height * screenScale }}
                  tabIndex={0}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  onPointerLeave={() => isPicking && sendMessage({ type: "hoverAt", x: -1, y: -1 })}
                  onWheel={handleWheel}
                  onKeyDown={handleKeyDown}
                  onPaste={(event) => {
                    event.preventDefault();
                    sendMessage({ type: "text", text: event.clipboardData.getData("text") });
                  }}
                >
                  <img ref={frameImageRef} alt="" draggable={false} style={{ display: hasFrame ? undefined : "none" }} />
                  {!hasFrame && <div className="screen-loading">Cargando…</div>}
                </div>
              </div>
              <div className="device-caption">
                <span>{viewport.device}</span>
                <span className="caption-sep">·</span>
                <span className="num">
                  {viewport.width}×{viewport.height} @{viewport.deviceScaleFactor}x{viewport.isLandscape ? " · horizontal" : ""}
                  {screenScale < 1 ? ` · ${Math.round(screenScale * 100)}%` : ""}
                </span>
                {pageTitle && (
                  <>
                    <span className="caption-sep">—</span>
                    <span className="caption-title">{pageTitle}</span>
                  </>
                )}
                <button
                  type="button"
                  className={!overflowReport ? "chip" : offenderCount ? "chip is-warning" : "chip is-success"}
                  onClick={() => (overflowReport ? setIsOverflowOpen((isOpen) => !isOpen) : sendMessage({ type: "overflow" }))}
                >
                  <Icon name="maximize-4" size={13} />
                  {!overflowReport ? "Revisar desborde" : offenderCount ? `Desborde ${offenderCount}` : "Sin desborde"}
                </button>
              </div>
            </div>
          )}

          {!isConnected && <div className="stage-empty">Conectando con el servidor…</div>}

          {draftAnnotation && viewport && (
            <div className="popover" style={findPopoverPosition()}>
              <div className="popover-head">
                <span className="marker is-selected">{queueCounterRef.current + 1}</span>
                <span className="crumbs">
                  {draftAnnotation.element ? (
                    <>
                      {draftAnnotation.element.component && <span className="crumb-component">&lt;{draftAnnotation.element.component}&gt;</span>}
                      {draftAnnotation.element.component && "›"}
                      <span className="crumb-tag">{elementName(draftAnnotation.element)}</span>
                    </>
                  ) : (
                    <span className="crumb-tag">Pantalla completa</span>
                  )}
                </span>
                <span className="kbd">Esc</span>
              </div>
              <textarea
                autoFocus
                rows={3}
                value={draftAnnotation.comment}
                placeholder="¿Qué hay que arreglar aquí?"
                onChange={(event) => setDraftAnnotation({ ...draftAnnotation, comment: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) addToQueue();
                  if (event.key === "Escape") setDraftAnnotation(null);
                }}
              />
              {draftAnnotation.element &&
                cssProSnapshot?.nodeId === draftAnnotation.element.nodeId &&
                cssProSnapshot.elementChangeCount > 0 && (
                  <span className="muted">Se adjuntan {cssProSnapshot.elementChangeCount} cambios de CSS que probaste.</span>
                )}
              <div className="popover-actions">
                <button type="button" className="btn sm ghost" onClick={() => setDraftAnnotation(null)}>
                  Descartar
                </button>
                <button type="button" className="btn sm" disabled={!draftAnnotation.comment.trim()} onClick={addToQueue}>
                  Agregar a la cola
                </button>
              </div>
            </div>
          )}

          {isOverflowOpen && overflowReport && (
            <div className="menu overflow-menu">
              <div className={overflowReport.scrollWidth > overflowReport.viewportWidth ? "menu-summary is-bad" : "menu-summary"}>
                {overflowReport.scrollWidth > overflowReport.viewportWidth
                  ? `La página mide ${overflowReport.scrollWidth}px en una pantalla de ${overflowReport.viewportWidth}px.`
                  : `Sin scroll horizontal (${overflowReport.viewportWidth}px).`}
              </div>
              {overflowReport.offenders.map((offender) => (
                <button key={offender.nodeId} type="button" className="menu-item" onClick={() => selectNode(offender.nodeId)}>
                  <span className="menu-item-name">{offender.component ? `<${offender.component}>` : elementName(offender)}</span>
                  <span className="menu-item-meta">{offender.selector}</span>
                  <span className="pill err">+{offender.overflowPx}px</span>
                </button>
              ))}
              <div className="menu-actions">
                <button type="button" className="btn sm ghost" onClick={clearMarks}>
                  Limpiar marcas
                </button>
                <button type="button" className="btn sm" onClick={() => sendMessage({ type: "overflow" })}>
                  Volver a revisar
                </button>
              </div>
            </div>
          )}

          {isMoreOpen && (
            <div className="menu more-menu">
              <button type="button" className="menu-item" onClick={() => lensAction(LENS_RECORD_BUTTON)}>
                <Icon name="record-circle" size={16} />
                Grabar la pantalla
              </button>
              <button type="button" className="menu-item" onClick={() => lensAction(LENS_RENDERS_BUTTON)}>
                <Icon name="flash" size={16} />
                Resaltar re-renders
              </button>
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  setAreMarkersHidden((isHidden) => !isHidden);
                  setIsMoreOpen(false);
                }}
              >
                <Icon name="eye" size={16} />
                {areMarkersHidden ? "Mostrar marcadores" : "Ocultar marcadores"}
              </button>
              <button type="button" className={settings.isTouch ? "menu-item is-active" : "menu-item"} onClick={toggleTouch}>
                <Icon name="touch-finger" size={16} />
                Simular toques
                <span className="kbd">T</span>
              </button>
              <button
                type="button"
                className="menu-item"
                onClick={() => {
                  setIsInspectorOpen((isOpen) => !isOpen);
                  setIsMoreOpen(false);
                }}
              >
                <Icon name="cpu" size={16} />
                {isInspectorOpen ? "Ocultar el inspector" : "Mostrar el inspector"}
              </button>
            </div>
          )}

          <div className="notices">
            {notices.map((notice) => (
              <div key={notice.id} className={notice.level === "error" ? "notice is-error" : "notice"}>
                {notice.text}
              </div>
            ))}
          </div>
        </section>

        <aside className="inspector" style={{ display: isInspectorOpen ? undefined : "none" }}>
          <div className="insp-head">
            {pickedElement ? (
              <>
                <div className="insp-head-top">
                  <span className="crumbs">
                    {(pickedElement.components ?? []).slice(0, 2).reverse().map((component) => (
                      <span key={component} className="crumb-component">
                        &lt;{component}&gt;<span className="crumb-sep">›</span>
                      </span>
                    ))}
                    <span className="crumb-tag">{elementName(pickedElement)}</span>
                  </span>
                  <span className="muted num">
                    {pickedElement.width}×{pickedElement.height}
                  </span>
                </div>
                <div className="insp-head-actions">
                  <button type="button" className="btn sm" onClick={() => copyText(pickedElement.selector, "Selector copiado")}>
                    <Icon name="copy" size={14} />
                    Copiar selector
                  </button>
                  <button type="button" className="btn sm" onClick={() => openAnnotation(pickedElement)}>
                    <Icon name="comment" size={14} />
                    Anotar
                  </button>
                  <button type="button" className="icon-button" aria-label="Quitar selección" title="Quitar selección" onClick={clearMarks}>
                    <Icon name="close" size={12} />
                  </button>
                </div>
              </>
            ) : (
              <div className="insp-head-top">
                <span className="muted">Ningún elemento elegido</span>
              </div>
            )}
          </div>

          <div className="tabs" role="tablist">
            {inspectorTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={inspectorTab === tab.id}
                className={inspectorTab === tab.id ? "tab is-active" : "tab"}
                onClick={() => setInspectorTab(tab.id)}
              >
                {tab.label}
                {tab.count !== undefined && tab.count > 0 && <span className={tab.hasAlert ? "count has-alert" : "count"}>{tab.count}</span>}
              </button>
            ))}
          </div>

          {(inspectorTab === "console" || inspectorTab === "network") && (
            <div className="log-toolbar">
              <input value={logFilter} onChange={(event) => setLogFilter(event.target.value)} placeholder="Filtrar…" spellCheck={false} />
              <button type="button" className={isErrorsOnly ? "chip is-active" : "chip"} onClick={() => setIsErrorsOnly(!isErrorsOnly)}>
                Solo errores
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label="Limpiar"
                title="Limpiar"
                onClick={() => (inspectorTab === "console" ? setConsoleEntries([]) : setNetworkEntries([]))}
              >
                <Icon name="trash" size={13} />
              </button>
            </div>
          )}

          {inspectorTab === "tree" && (
            <div className="log-toolbar">
              <input
                value={treeFilter}
                onChange={(event) => setTreeFilter(event.target.value)}
                placeholder="Buscar componente, etiqueta o clase…"
                spellCheck={false}
              />
              <button type="button" className="icon-button" aria-label="Actualizar" title="Actualizar" onClick={() => sendMessage({ type: "tree" })}>
                <Icon name="refresh" size={14} />
              </button>
            </div>
          )}

          <div className="insp-scroll" ref={inspectorTab === "tree" ? treeBodyRef : undefined} onMouseLeave={inspectorTab === "tree" ? restoreHighlight : undefined}>
            {inspectorTab === "styles" &&
              (pickedElement ? (
                cssProSnapshot ? (
                  <CssProHost
                    snapshot={cssProSnapshot}
                    onEdit={editCss}
                    onPreview={(property, value) => sendCssPro("preview", { property, value })}
                    onSetState={(state) => sendCssPro("state", { state })}
                    onSelectNode={selectNode}
                    onReset={() => sendCssPro("reset")}
                    onCopy={copyText}
                  />
                ) : (
                  <div className="empty">Leyendo estilos…</div>
                )
              ) : (
                renderEmptyInspector()
              ))}

            {inspectorTab === "box" &&
              (pickedElement?.box ? (
                <section className="insp-section">
                  <BoxModelDiagram box={pickedElement.box} />
                  <div className="kv">
                    <span className="kv-key">Tamaño</span>
                    <span className="kv-value num">
                      {pickedElement.width}×{pickedElement.height}
                    </span>
                    <span className="kv-key">Posición</span>
                    <span className="kv-value num">
                      {pickedElement.rect ? `${pickedElement.rect.left}, ${pickedElement.rect.top}` : "–"}
                    </span>
                    <span className="kv-key">box-sizing</span>
                    <span className="kv-value">{pickedElement.styles["box-sizing"] ?? "–"}</span>
                  </div>
                </section>
              ) : (
                renderEmptyInspector()
              ))}

            {inspectorTab === "tree" && (
              <div className="tree">
                {!tree && (
                  <div className="skeleton">
                    {SKELETON_WIDTHS.map((width, rowIndex) => (
                      <span key={rowIndex} className="skeleton-row" style={{ width: `${width}%`, marginLeft: Math.min(rowIndex, 6 - rowIndex) * 12 }} />
                    ))}
                    <span className="muted">Cargando estructura…</span>
                  </div>
                )}
                {tree && !normalizedTreeFilter && (
                  <TreeRow
                    node={tree}
                    depth={0}
                    openIds={openNodeIds}
                    selectedId={selectedNodeId}
                    onToggle={toggleNode}
                    onSelect={selectNode}
                    onHover={highlightNode}
                  />
                )}
                {tree &&
                  normalizedTreeFilter &&
                  (treeMatches.length ? (
                    treeMatches.map((node) => (
                      <div
                        key={node.id}
                        className={selectedNodeId === node.id ? "tree-row is-selected" : "tree-row"}
                        data-node-id={node.id}
                        onClick={() => selectNode(node.id)}
                        onMouseEnter={() => highlightNode(node.id)}
                      >
                        {node.component && <span className="tree-component">&lt;{node.component}&gt;</span>}
                        <span className="tree-label">{node.label}</span>
                        {node.text && <span className="tree-text">{node.text}</span>}
                      </div>
                    ))
                  ) : (
                    <div className="empty">Nada coincide con "{treeFilter}".</div>
                  ))}
                {isTreeTruncated && <div className="empty">Árbol recortado: la página tiene demasiados nodos.</div>}
              </div>
            )}

            {inspectorTab === "console" &&
              (visibleConsole.length ? (
                visibleConsole.map((entry) => (
                  <div key={entry.id} className={`log-row level-${entry.level}`}>
                    <span className="log-text">{entry.text}</span>
                    {entry.source && <span className="log-source">{entry.source}</span>}
                  </div>
                ))
              ) : (
                <div className="empty">{consoleEntries.length ? "Nada coincide con el filtro." : "Sin mensajes de consola."}</div>
              ))}

            {inspectorTab === "network" &&
              (visibleNetwork.length ? (
                visibleNetwork.map((entry) => {
                  const hasFailed = Boolean(entry.failure) || (entry.status ?? 0) >= 400;
                  return (
                    <div key={entry.id} className={hasFailed ? "net-row has-failed" : "net-row"} title={entry.url}>
                      <span className="net-status">{entry.failure ? "ERR" : entry.status === undefined ? "…" : entry.status}</span>
                      <span className="net-method">{entry.method}</span>
                      <span className="net-name">{shortenUrl(entry.url)}</span>
                      <span className="net-meta">{entry.resourceType}</span>
                      <span className="net-meta">{formatBytes(entry.size)}</span>
                      <span className="net-meta">{entry.duration !== undefined ? `${entry.duration} ms` : ""}</span>
                    </div>
                  );
                })
              ) : (
                <div className="empty">{networkEntries.length ? "Nada coincide con el filtro." : "Sin peticiones de red."}</div>
              ))}
          </div>

          <AnnotationTray
            queue={queue}
            selectedId={selectedQueueId}
            agents={agents}
            agentName={agentName}
            isAgentationAvailable={isAgentationAvailable}
            sendError={sendError}
            onAgentChange={setAgentName}
            onSelect={selectQueueItem}
            onRemove={removeQueueItem}
            onSend={sendQueue}
            onAnnotateScreen={() => openAnnotation(null)}
            onCopy={copyText}
          />
        </aside>
      </main>
    </div>
  );
};
