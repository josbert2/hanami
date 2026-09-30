import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, WheelEvent } from "react";
import { Icon } from "./icons";

interface DeviceOption {
  name: string;
  group: string;
  width: number;
  height: number;
  deviceScaleFactor: number;
}

interface NetworkPreset {
  key: string;
  label: string;
}

interface Viewport {
  device: string;
  width: number;
  height: number;
  deviceScaleFactor: number;
  isLandscape: boolean;
}

interface ConsoleEntry {
  id: number;
  level: string;
  text: string;
  source: string;
}

interface NetworkEntry {
  id: number;
  method: string;
  url: string;
  resourceType: string;
  status?: number;
  size?: number;
  duration?: number;
  failure?: string;
}

interface PickedElement {
  nodeId: number;
  styles: Record<string, string>;
  selector: string;
  component: string | null;
  tag: string;
  text: string;
  width: number;
  height: number;
}

interface TreeNode {
  id: number;
  label: string;
  component: string | null;
  text: string;
  children: Array<TreeNode>;
}

interface OverflowReport {
  viewportWidth: number;
  scrollWidth: number;
  offenders: Array<PickedElement & { overflowPx: number }>;
}

interface ClaudeAgent {
  name: string;
  isAlive: boolean;
}

interface Notice {
  id: number;
  level: "info" | "error";
  text: string;
}

type PanelTab = "structure" | "console" | "network" | "overflow" | "annotate";
type PointerMode = "mouse" | "touch" | "inspect";

interface LensAction {
  buttonId: string;
  icon: string;
  label: string;
  hint: string;
}

// Buttons of the react-scan toolbar running inside the emulated page.
const LENS_ACTIONS: Array<LensAction> = [
  { buttonId: "react-scan-inspect-element", icon: "lens-inspect", label: "Inspeccionar", hint: "Inspector de componentes de react-scan" },
  { buttonId: "react-scan-play-pause", icon: "play", label: "Editor", hint: "Editar estilos del elemento" },
  { buttonId: "react-scan-annotate", icon: "annotate", label: "Anotar", hint: "Anotar para Claude con Agentation" },
  { buttonId: "react-scan-capture", icon: "camera", label: "Capturar", hint: "Capturas y dibujo encima" },
  { buttonId: "react-scan-record", icon: "record", label: "Grabar", hint: "Grabar la pantalla" },
  { buttonId: "react-scan-notifications", icon: "bell", label: "Rendimiento", hint: "Renders lentos detectados" },
  { buttonId: "react-scan-music", icon: "music", label: "Música", hint: "Reproductor de react-scan" },
];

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
const NOTICE_DURATION_MS = 3500;
const ANY_AGENT = "*";
const AGENTS_REFRESH_MS = 5000;
const AGENT_INSTRUCTION = "escucha anotaciones como relay";
const CPU_RATES = [1, 2, 4, 6];
const TREE_INDENT_PX = 12;
const TREE_DEFAULT_OPEN_DEPTH = 3;
const MAX_TREE_MATCHES = 200;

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

interface TreeRowProps {
  node: TreeNode;
  depth: number;
  openIds: Set<number>;
  selectedId: number | null;
  onToggle: (nodeId: number) => void;
  onSelect: (nodeId: number) => void;
  onHover: (nodeId: number) => void;
}

const TreeRow = ({ node, depth, openIds, selectedId, onToggle, onSelect, onHover }: TreeRowProps) => {
  const isOpen = openIds.has(node.id);
  const hasChildren = node.children.length > 0;
  return (
    <>
      <div
        className={selectedId === node.id ? "tree-row is-selected" : "tree-row"}
        style={{ paddingLeft: 6 + depth * TREE_INDENT_PX }}
        data-node-id={node.id}
        onClick={() => onSelect(node.id)}
        onMouseEnter={() => onHover(node.id)}
      >
        <button
          type="button"
          className={isOpen ? "tree-caret is-open" : "tree-caret"}
          style={{ visibility: hasChildren ? "visible" : "hidden" }}
          onClick={(event) => {
            event.stopPropagation();
            onToggle(node.id);
          }}
        >
          <Icon name="forward" size={10} />
        </button>
        {node.component && <span className="tree-component">&lt;{node.component}&gt;</span>}
        <span className="tree-label">{node.label}</span>
        {node.text && <span className="tree-text">{node.text}</span>}
      </div>
      {isOpen &&
        node.children.map((child) => (
          <TreeRow
            key={child.id}
            node={child}
            depth={depth + 1}
            openIds={openIds}
            selectedId={selectedId}
            onToggle={onToggle}
            onSelect={onSelect}
            onHover={onHover}
          />
        ))}
    </>
  );
};

interface LabSettings {
  url: string;
  device: string;
  isLandscape: boolean;
  network: string;
  cpuRate: number;
}

const DEFAULT_SETTINGS: LabSettings = {
  url: "http://localhost:4330",
  device: "iPhone 15",
  isLandscape: false,
  network: "none",
  cpuRate: 1,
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
  const [frame, setFrame] = useState<string | null>(null);
  const [pageTitle, setPageTitle] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [pointerMode, setPointerMode] = useState<PointerMode>("mouse");
  const mouseMoveFrameRef = useRef(0);
  const [labMode, setLabMode] = useState<"mobile" | "desktop">("mobile");
  const [labName, setLabName] = useState("mobile-lab");
  const bezelPx = labMode === "desktop" ? 0 : BEZEL_PX;
  // Inside the Lens app the lab is one panel among others, so the inspector starts folded to leave room for the page.
  const [isInspectorOpen, setIsInspectorOpen] = useState(!IS_EMBEDDED);
  const [activeTab, setActiveTab] = useState<PanelTab>("structure");
  const [tree, setTree] = useState<TreeNode | null>(null);
  const [isTreeTruncated, setIsTreeTruncated] = useState(false);
  const [openNodeIds, setOpenNodeIds] = useState<Set<number>>(new Set());
  const [treeFilter, setTreeFilter] = useState("");
  const [consoleEntries, setConsoleEntries] = useState<Array<ConsoleEntry>>([]);
  const [networkEntries, setNetworkEntries] = useState<Array<NetworkEntry>>([]);
  const [logFilter, setLogFilter] = useState("");
  const [isErrorsOnly, setIsErrorsOnly] = useState(false);
  const [pickedElement, setPickedElement] = useState<PickedElement | null>(null);
  const [overflowReport, setOverflowReport] = useState<OverflowReport | null>(null);
  const [agents, setAgents] = useState<Array<ClaudeAgent>>([]);
  const [isAgentationAvailable, setIsAgentationAvailable] = useState(true);
  const [agentName, setAgentName] = useState(ANY_AGENT);
  const [comment, setComment] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [notices, setNotices] = useState<Array<Notice>>([]);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });

  const socketRef = useRef<WebSocket | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const screenRef = useRef<HTMLDivElement | null>(null);
  const isPointerDownRef = useRef(false);
  const logCounterRef = useRef(0);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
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

  const updateSettings = (partialSettings: Partial<LabSettings>) => {
    const nextSettings = { ...settingsRef.current, ...partialSettings };
    setSettings(nextSettings);
    saveSettings(nextSettings);
    return nextSettings;
  };

  useEffect(() => {
    let isDisposed = false;
    let reconnectTimer = 0;

    const connect = () => {
      const socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/lab`);
      socketRef.current = socket;

      socket.onopen = () => {
        setIsConnected(true);
        const current = settingsRef.current;
        socket.send(JSON.stringify({ type: "open", ...current }));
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
            setFrame(null);
            break;
          case "frame":
            setFrame(message.data);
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
          case "picked":
            setPickedElement(message.element);
            if (message.element && message.source !== "tree") {
              if (activeTabRef.current === "structure") {
                socket.send(JSON.stringify({ type: "tree" }));
              } else {
                setActiveTab("annotate");
              }
            }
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
            setActiveTab("overflow");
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
            setIsSending(false);
            if (message.ok) {
              setComment("");
              pushNotice("info", "Anotación enviada a Claude");
            } else {
              pushNotice("error", `No se pudo enviar: ${message.error}`);
            }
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
    if (activeTab === "annotate") sendMessage({ type: "agents" });
    if (activeTab === "structure") sendMessage({ type: "tree" });
    if (activeTab !== "annotate") return;
    const agentsTimer = window.setInterval(() => sendMessage({ type: "agents" }), AGENTS_REFRESH_MS);
    return () => window.clearInterval(agentsTimer);
  }, [activeTab]);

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
      treeBodyRef.current
        ?.querySelector(`[data-node-id="${selectedNodeId}"]`)
        ?.scrollIntoView({ block: "nearest" });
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
      if (command.type === "pointerMode") setPointerMode(command.mode);
      if (command.type === "device") changeDevice(command.name, false);
    };
    window.addEventListener("message", handleCommand);
    return () => window.removeEventListener("message", handleCommand);
  }, []);

  const normalizedTreeFilter = treeFilter.trim().toLowerCase();
  const treeMatches = tree && normalizedTreeFilter ? findMatchingNodes(tree, normalizedTreeFilter) : [];

  const screenScale = useMemo(() => {
    if (!viewport || !stageSize.width) return 1;
    if (IS_CLEAN && labMode === "desktop") return 1;
    const windowBarPx = labMode === "desktop" ? WINDOW_BAR_PX : 0;
    const availableWidth = stageSize.width - STAGE_PADDING_PX * 2 - bezelPx * 2;
    const availableHeight = stageSize.height - STAGE_PADDING_PX * 2 - bezelPx * 2 - 24 - windowBarPx;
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

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const point = toViewportPoint(event.clientX, event.clientY);
    if (!point) return;
    event.currentTarget.focus();
    if (pointerMode === "inspect") {
      sendMessage({ type: "pick", ...point });
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    isPointerDownRef.current = true;
    if (pointerMode === "mouse") {
      sendMessage({ type: "mouse", phase: "down", ...point });
      return;
    }
    sendMessage({ type: "touch", phase: "start", ...point });
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (pointerMode === "mouse") {
      // Hover matters with a mouse, so moves go out even without a button pressed, one per frame.
      if (mouseMoveFrameRef.current) return;
      const { clientX, clientY } = event;
      mouseMoveFrameRef.current = requestAnimationFrame(() => {
        mouseMoveFrameRef.current = 0;
        const point = toViewportPoint(clientX, clientY);
        if (point) sendMessage({ type: "mouse", phase: "move", isDragging: isPointerDownRef.current, ...point });
      });
      return;
    }
    if (!isPointerDownRef.current) return;
    const point = toViewportPoint(event.clientX, event.clientY);
    if (point) sendMessage({ type: "touch", phase: "move", ...point });
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;
    if (pointerMode === "mouse") {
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
    setPickedElement(null);
    setOverflowReport(null);
    sendMessage({ type: "setDevice", device: nextSettings.device, isLandscape: nextSettings.isLandscape });
  };

  const changeThrottle = (partialSettings: Pick<Partial<LabSettings>, "network" | "cpuRate">) => {
    const nextSettings = updateSettings(partialSettings);
    sendMessage({ type: "throttle", network: nextSettings.network, cpuRate: nextSettings.cpuRate });
  };

  const submitUrl = () => {
    setPickedElement(null);
    setOverflowReport(null);
    sendMessage({ type: "navigate", url: urlDraft });
  };

  const sendAnnotation = () => {
    if (!comment.trim() || isSending) return;
    setIsSending(true);
    sendMessage({ type: "annotate", comment: comment.trim(), agent: agentName, element: pickedElement });
  };

  const clearMarks = () => {
    setOverflowReport(null);
    setPickedElement(null);
    sendMessage({ type: "clearMarks" });
  };

  const normalizedFilter = logFilter.trim().toLowerCase();
  const visibleConsole = consoleEntries.filter(
    (entry) =>
      (!isErrorsOnly || entry.level === "error") &&
      (!normalizedFilter || entry.text.toLowerCase().includes(normalizedFilter)),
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

  const panelTabs: Array<{ id: PanelTab; label: string; count?: number; hasAlert?: boolean }> = [
    { id: "structure", label: "Estructura" },
    { id: "console", label: "Consola", count: consoleEntries.length, hasAlert: consoleErrorCount > 0 },
    { id: "network", label: "Red", count: networkEntries.length, hasAlert: networkErrorCount > 0 },
    { id: "overflow", label: "Desborde", count: overflowReport?.offenders.length, hasAlert: Boolean(overflowReport?.offenders.length) },
    { id: "annotate", label: "Anotar" },
  ];

  return (
    <div className={IS_CLEAN ? "lab is-clean" : "lab"}>
      <header className="topbar">
        <div className="brand" style={{ display: IS_EMBEDDED ? "none" : undefined }}>
          <span className={isConnected ? "status-dot is-alive" : "status-dot"} />
          {labName}
        </div>

        <div className="button-group">
          <button type="button" className="icon-button" title="Atrás" onClick={() => sendMessage({ type: "back" })}>
            <Icon name="back" />
          </button>
          <button type="button" className="icon-button" title="Adelante" onClick={() => sendMessage({ type: "forward" })}>
            <Icon name="forward" />
          </button>
          <button type="button" className="icon-button" title="Recargar" onClick={() => sendMessage({ type: "reload" })}>
            <Icon name="reload" />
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
          />
          <button type="submit" className="primary-button">
            Abrir
          </button>
        </form>

        <label className="select-field">
          <select value={settings.device} onChange={(event) => changeDevice(event.target.value, settings.isLandscape)}>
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
          title="Rotar"
          onClick={() => changeDevice(settings.device, !settings.isLandscape)}
        >
          <Icon name="rotate" />
        </button>

        <label className="select-field is-compact" title="Red">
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

        <label className="select-field is-compact" title="CPU">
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

        <button type="button" className="icon-button" title="Captura" onClick={() => sendMessage({ type: "screenshot" })}>
          <Icon name="camera" />
        </button>
      </header>

      <main className="workspace">
        <aside className="lens-panel" aria-label="Herramientas de react-scan">
          <span className="lens-panel-title">Lens</span>
          {LENS_ACTIONS.map((lensAction) => (
            <button
              key={lensAction.buttonId}
              type="button"
              className="lens-panel-button"
              title={lensAction.hint}
              onClick={() => sendMessage({ type: "lens", buttonId: lensAction.buttonId })}
            >
              <span className="lens-panel-icon">
                <Icon name={lensAction.icon} size={15} />
              </span>
              {lensAction.label}
            </button>
          ))}
        </aside>
        <section className="stage" ref={stageRef}>
          <div className="stage-tools">
            <div className="segmented">
              <button
                type="button"
                className={pointerMode === "mouse" ? "is-active" : ""}
                onClick={() => setPointerMode("mouse")}
                title="Mouse normal: hover, clic y arrastre como en escritorio"
              >
                <Icon name="inspect" size={13} />
                Mouse
              </button>
              <button
                type="button"
                className={pointerMode === "touch" ? "is-active" : ""}
                onClick={() => setPointerMode("touch")}
              >
                <Icon name="touch" size={13} />
                Tocar
              </button>
              <button
                type="button"
                className={pointerMode === "inspect" ? "is-active" : ""}
                onClick={() => setPointerMode("inspect")}
              >
                <Icon name="inspect" size={13} />
                Inspeccionar
              </button>
            </div>
            <button type="button" className="ghost-button" onClick={() => sendMessage({ type: "overflow" })}>
              <Icon name="ruler" size={13} />
              Revisar desborde
            </button>
            <button type="button" className="ghost-button" onClick={clearMarks}>
              <Icon name="close" size={13} />
              Limpiar marcas
            </button>
            <button
              type="button"
              className="ghost-button"
              style={{ marginLeft: "auto" }}
              onClick={() => setIsInspectorOpen((isOpen) => !isOpen)}
            >
              <Icon name="inspect" size={13} />
              {isInspectorOpen ? "Ocultar panel" : "Consola y red"}
            </button>
          </div>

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
                  className={`screen is-${pointerMode === "inspect" ? "inspecting" : pointerMode}`}
                  style={{ width: viewport.width * screenScale, height: viewport.height * screenScale }}
                  tabIndex={0}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  onWheel={handleWheel}
                  onKeyDown={handleKeyDown}
                  onPaste={(event) => {
                    event.preventDefault();
                    sendMessage({ type: "text", text: event.clipboardData.getData("text") });
                  }}
                >
                  {frame ? (
                    <img src={`data:image/jpeg;base64,${frame}`} alt="" draggable={false} />
                  ) : (
                    <div className="screen-loading">Cargando…</div>
                  )}
                </div>
              </div>
              <div className="device-caption">
                {viewport.device}
                {viewport.isLandscape ? " · horizontal" : ""} · {viewport.width}×{viewport.height} @{viewport.deviceScaleFactor}x
                {screenScale < 1 ? ` · ${Math.round(screenScale * 100)}%` : ""}
                {pageTitle ? <span className="caption-title"> — {pageTitle}</span> : null}
              </div>
            </div>
          )}

          {!isConnected && <div className="stage-empty">Conectando con el servidor…</div>}

          <div className="notices">
            {notices.map((notice) => (
              <div key={notice.id} className={notice.level === "error" ? "notice is-error" : "notice"}>
                {notice.text}
              </div>
            ))}
          </div>
        </section>

        <aside className="panel" style={{ display: isInspectorOpen ? undefined : "none" }}>
          <div className="tabs">
            {panelTabs.map((panelTab) => (
              <button
                key={panelTab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === panelTab.id}
                className={activeTab === panelTab.id ? "tab is-active" : "tab"}
                onClick={() => setActiveTab(panelTab.id)}
              >
                {panelTab.label}
                {panelTab.count !== undefined && (
                  <span className={panelTab.hasAlert ? "tab-count has-alert" : "tab-count"}>{panelTab.count}</span>
                )}
              </button>
            ))}
          </div>

          {(activeTab === "console" || activeTab === "network") && (
            <div className="log-toolbar">
              <input
                value={logFilter}
                onChange={(event) => setLogFilter(event.target.value)}
                placeholder="Filtrar…"
                spellCheck={false}
              />
              <button
                type="button"
                className={isErrorsOnly ? "chip is-active" : "chip"}
                onClick={() => setIsErrorsOnly(!isErrorsOnly)}
              >
                Solo errores
              </button>
              <button
                type="button"
                className="icon-button"
                title="Limpiar"
                onClick={() => (activeTab === "console" ? setConsoleEntries([]) : setNetworkEntries([]))}
              >
                <Icon name="trash" size={13} />
              </button>
            </div>
          )}

          {activeTab === "structure" && (
            <div className="log-toolbar">
              <input
                value={treeFilter}
                onChange={(event) => setTreeFilter(event.target.value)}
                placeholder="Buscar componente, etiqueta o clase…"
                spellCheck={false}
              />
              <button type="button" className="icon-button" title="Actualizar" onClick={() => sendMessage({ type: "tree" })}>
                <Icon name="reload" size={13} />
              </button>
            </div>
          )}

          {activeTab === "structure" && (
            <div className="structure">
              <div className="tree" ref={treeBodyRef} onMouseLeave={restoreHighlight}>
                {!tree && <div className="empty">Cargando estructura…</div>}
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

              {pickedElement && (
                <div className="node-detail">
                  <div className="element-head">
                    <span className="element-name">
                      {pickedElement.component ? `<${pickedElement.component}>` : pickedElement.tag}
                    </span>
                    <span className="element-size">
                      {pickedElement.width}×{pickedElement.height}
                    </span>
                    <button type="button" className="chip" onClick={() => setActiveTab("annotate")}>
                      Anotar
                    </button>
                  </div>
                  <div className="element-selector">{pickedElement.selector}</div>
                  <div className="style-table">
                    {Object.entries(pickedElement.styles ?? {}).map(([property, value]) => (
                      <div key={property} className="style-row">
                        <span className="style-property">{property}</span>
                        <span className="style-value">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="panel-body" style={{ display: activeTab === "structure" ? "none" : undefined }}>
            {activeTab === "console" &&
              (visibleConsole.length ? (
                visibleConsole.map((entry) => (
                  <div key={entry.id} className={`log-row level-${entry.level}`}>
                    <span className="log-text">{entry.text}</span>
                    {entry.source && <span className="log-source">{entry.source}</span>}
                  </div>
                ))
              ) : (
                <div className="empty">Sin mensajes de consola.</div>
              ))}

            {activeTab === "network" &&
              (visibleNetwork.length ? (
                visibleNetwork.map((entry) => {
                  const hasFailed = Boolean(entry.failure) || (entry.status ?? 0) >= 400;
                  return (
                    <div key={entry.id} className={hasFailed ? "net-row has-failed" : "net-row"} title={entry.url}>
                      <span className="net-status">
                        {entry.failure ? "ERR" : entry.status === undefined ? "…" : entry.status}
                      </span>
                      <span className="net-method">{entry.method}</span>
                      <span className="net-name">{shortenUrl(entry.url)}</span>
                      <span className="net-meta">{entry.resourceType}</span>
                      <span className="net-meta">{formatBytes(entry.size)}</span>
                      <span className="net-meta">{entry.duration !== undefined ? `${entry.duration} ms` : ""}</span>
                    </div>
                  );
                })
              ) : (
                <div className="empty">Sin peticiones de red.</div>
              ))}

            {activeTab === "overflow" &&
              (overflowReport ? (
                <>
                  <div className={overflowReport.scrollWidth > overflowReport.viewportWidth ? "summary is-bad" : "summary is-good"}>
                    {overflowReport.scrollWidth > overflowReport.viewportWidth
                      ? `La página mide ${overflowReport.scrollWidth}px de ancho en una pantalla de ${overflowReport.viewportWidth}px: hay scroll horizontal.`
                      : `Sin scroll horizontal (${overflowReport.viewportWidth}px).`}
                  </div>
                  {overflowReport.offenders.map((offender, offenderIndex) => (
                    <div key={offenderIndex} className="element-card">
                      <div className="element-head">
                        <span className="element-name">{offender.component ? `<${offender.component}>` : offender.tag}</span>
                        <span className="overflow-badge">+{offender.overflowPx}px</span>
                      </div>
                      <div className="element-selector">{offender.selector}</div>
                      {offender.text && <div className="element-text">{offender.text}</div>}
                    </div>
                  ))}
                  {!overflowReport.offenders.length && <div className="empty">Ningún elemento se sale de la pantalla.</div>}
                </>
              ) : (
                <div className="empty">
                  Usa <strong>Revisar desborde</strong> para marcar en rojo los elementos que se salen del ancho de la pantalla.
                </div>
              ))}

            {activeTab === "annotate" && (
              <div className="annotate">
                {pickedElement ? (
                  <div className="element-card is-picked">
                    <div className="element-head">
                      <span className="element-name">
                        {pickedElement.component ? `<${pickedElement.component}>` : pickedElement.tag}
                      </span>
                      <span className="element-size">
                        {pickedElement.width}×{pickedElement.height}
                      </span>
                      <button type="button" className="icon-button" title="Quitar" onClick={clearMarks}>
                        <Icon name="close" size={12} />
                      </button>
                    </div>
                    <div className="element-selector">{pickedElement.selector}</div>
                    {pickedElement.text && <div className="element-text">{pickedElement.text}</div>}
                  </div>
                ) : (
                  <div className="hint">
                    Sin elemento: se anota la pantalla completa. Con <strong>Inspeccionar</strong> puedes tocar un elemento para
                    apuntarlo.
                  </div>
                )}

                <textarea
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="¿Qué hay que arreglar en este teléfono?"
                  rows={5}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) sendAnnotation();
                  }}
                />

                <div className="annotate-actions">
                  <label className="select-field">
                    <span className="select-label">Enviar a</span>
                    <select value={agentName} onChange={(event) => setAgentName(event.target.value)}>
                      <option value={ANY_AGENT}>Cualquier sesión</option>
                      {agents.map((agent) => (
                        <option key={agent.name} value={agent.name}>
                          {agent.name} {agent.isAlive ? "· escuchando" : "· inactiva"}
                        </option>
                      ))}
                    </select>
                    <Icon name="chevron" size={11} />
                  </label>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={!comment.trim() || isSending}
                    onClick={sendAnnotation}
                  >
                    <Icon name="send" size={12} />
                    {isSending ? "Enviando…" : "Enviar"}
                  </button>
                </div>

                {isAgentationAvailable && agents.length === 0 && (
                  <div className="hint is-instruction">
                    Ninguna terminal registrada. En Claude Code di:
                    <button
                      type="button"
                      className="instruction-copy"
                      title="Copiar"
                      onClick={() => {
                        navigator.clipboard.writeText(AGENT_INSTRUCTION).then(
                          () => pushNotice("info", "Instrucción copiada"),
                          () => pushNotice("error", "No se pudo copiar"),
                        );
                      }}
                    >
                      {AGENT_INSTRUCTION}
                    </button>
                  </div>
                )}
                {!isAgentationAvailable && (
                  <div className="hint is-warning">
                    No hay conexión con Agentation. Levántalo con <strong>npx agentation-mcp server</strong>.
                  </div>
                )}
                <div className="hint">
                  Se adjunta una captura, el dispositivo, el viewport y los últimos errores de consola y red.
                </div>
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
};
