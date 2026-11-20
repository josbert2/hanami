import { signal, useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { createPortal } from "preact/compat";
import { Icon } from "~web/components/icon";
import { COMPANION_ATTACHMENT_ENDPOINT, OUTPUT_PREVIEW_Z_INDEX, REACT_SCAN_ROOT_ID } from "~web/constants";
import { ANY_AGENT, type ClaudeAgent, createAnnotation, fetchClaudeAgents } from "~web/utils/agentation-server";
import { buildLensApiUrl } from "~web/utils/build-lens-api-url";
import { captureElement } from "~web/utils/capture-element";
import { buildFeaturePack, type FeaturePack, featurePackMarkdown, type FeatureSection } from "~web/utils/extract-feature";
import { fetchKitCatalog, fetchProjectSkills, loadKits, signalKits } from "~web/utils/lens-kits";
import { CAPTURE_OVERLAY_SELECTOR } from "~web/utils/page-capture";
import { getDestinationLabel, readSavedDestination } from "./agentation-send-bar";
import { LensSelect } from "./lens-select";

// "Extraer feature" in the toolbar: pick a part of any page, like Lens' inspector, and get it as one pack — HTML,
// the CSS that touches it, its React components with their compiled (and, with a source map, original) code — to
// copy, download, or hand to Claude to rebuild in your project.

export const signalFeaturePicker = /* @__PURE__ */ signal(false);
const signalFeatureTarget = /* @__PURE__ */ signal<Element | null>(null);

interface HighlightBox {
  left: number;
  top: number;
  width: number;
  height: number;
  label: string;
}

const findPageElement = (clientX: number, clientY: number) =>
  document
    .elementsFromPoint(clientX, clientY)
    .find((candidate) => !candidate.closest(CAPTURE_OVERLAY_SELECTOR) && candidate !== document.documentElement && candidate !== document.body) ?? null;

const labelOf = (element: Element) => {
  const classes = Array.from(element.classList).slice(0, 2);
  return `${element.tagName.toLowerCase()}${classes.length ? `.${classes.join(".")}` : ""}`;
};

const FeaturePicker = () => {
  const highlight = useSignal<HighlightBox | null>(null);

  useEffect(() => {
    // Alt+↑ widens the pick to the parent (a whole card instead of its title), Alt+↓ goes back.
    let hovered: Element | null = null;
    const trail: Array<Element> = [];
    const show = (element: Element | null) => {
      const rect = element?.getBoundingClientRect();
      highlight.value = element && rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height, label: labelOf(element) } : null;
    };
    const handlePointerMove = (event: PointerEvent) => {
      const under = findPageElement(event.clientX, event.clientY);
      // Still inside the widened pick: keep it, so a small move doesn't undo Alt+↑.
      if (trail.length && under && hovered?.contains(under)) return;
      hovered = under;
      trail.length = 0;
      show(hovered);
    };
    const handleClick = (event: MouseEvent) => {
      const picked = hovered ?? findPageElement(event.clientX, event.clientY);
      if (!picked) return;
      event.preventDefault();
      event.stopPropagation();
      signalFeaturePicker.value = false;
      signalFeatureTarget.value = picked;
    };
    const blockPointer = (event: PointerEvent) => {
      if (findPageElement(event.clientX, event.clientY)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        signalFeaturePicker.value = false;
      } else if (event.altKey && event.key === "ArrowUp" && hovered?.parentElement && hovered.parentElement !== document.body) {
        event.preventDefault();
        trail.push(hovered);
        hovered = hovered.parentElement;
        show(hovered);
      } else if (event.altKey && event.key === "ArrowDown" && trail.length) {
        event.preventDefault();
        hovered = trail.pop() ?? hovered;
        show(hovered);
      }
    };
    document.addEventListener("pointermove", handlePointerMove, true);
    document.addEventListener("pointerdown", blockPointer, true);
    document.addEventListener("click", handleClick, true);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointermove", handlePointerMove, true);
      document.removeEventListener("pointerdown", blockPointer, true);
      document.removeEventListener("click", handleClick, true);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, []);

  const box = highlight.value;
  return (
    <>
      <div
        className="fixed left-1/2 top-4 -translate-x-1/2 px-3 py-1.5 rounded-full bg-[#0a0a0a] text-[11.5px] font-mono text-white pointer-events-none"
        style={{ border: "1px solid #2a2a2a", zIndex: OUTPUT_PREVIEW_Z_INDEX }}
      >
        Elige la parte a extraer · Alt+↑ toma el contenedor · Esc para cancelar
      </div>
      {box && (
        <>
          <div
            className="fixed pointer-events-none rounded-sm"
            style={{
              left: `${box.left}px`,
              top: `${box.top}px`,
              width: `${box.width}px`,
              height: `${box.height}px`,
              zIndex: OUTPUT_PREVIEW_Z_INDEX - 1,
              border: "2px solid #8e61e3",
              background: "rgba(142, 97, 227, 0.12)",
            }}
          />
          <div
            className="fixed pointer-events-none px-1.5 py-0.5 rounded bg-[#8e61e3] text-white text-[10.5px] font-mono"
            style={{ left: `${box.left}px`, top: `${Math.max(0, box.top - 20)}px`, zIndex: OUTPUT_PREVIEW_Z_INDEX - 1 }}
          >
            {box.label} · {Math.round(box.width)}×{Math.round(box.height)}
          </div>
        </>
      )}
    </>
  );
};

const slugOf = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "feature";

const uploadToLens = async (name: string, body: Blob) => {
  const response = await fetch(buildLensApiUrl(`${COMPANION_ATTACHMENT_ENDPOINT}?nombre=${encodeURIComponent(name)}`), { method: "POST", body });
  if (!response.ok) throw new Error(`Lens respondió ${response.status}`);
  return ((await response.json()) as { ruta: string }).ruta;
};

// How Claude should take the pack: straight into the project, or through one of the Replica skills (clean-room).
type PackDetail = "Compact" | "Standard" | "Detailed" | "Forensic";

interface EmulateMode {
  id: string;
  label: string;
  hint: string;
  action: string;
  lines: (name: string, url: string) => Array<string>;
  // Picking the mode also turns these on: Full wants every byte of the pack and the REA skill.
  skills?: Array<string>;
  detail?: PackDetail;
}

const CLEAN_ROOM = "No copies textos, marca ni recursos del original: solo cómo funciona.";

const EMULATE_MODES: Array<EmulateMode> = [
  {
    id: "directo",
    action: "Emular con Claude",
    label: "Directo",
    hint: "La recrea ya en este proyecto",
    lines: (name, url) => [
      `Emula en este proyecto la feature «${name}» que extraje de ${url}.`,
      "Lee el paquete completo: trae su HTML, el CSS que la afecta, sus componentes con su código compilado y, si había source map, el original.",
      `Recrea cómo funciona (estructura, estados, interacciones y animaciones) con nuestro stack, nuestros componentes y nuestros tokens. ${CLEAN_ROOM} Verifícalo con una captura al terminar.`,
    ],
  },
  {
    id: "full",
    action: "Sacarla entera con /rea",
    label: "Full",
    hint: "/rea: la saca entera y crea el componente igual",
    skills: ["rea"],
    detail: "Forensic",
    lines: (name, url) => [
      `/rea la feature «${name}» de ${url}: sácala entera y créala como componente en este proyecto, con el mismo diseño.`,
      "El paquete adjunto es la copia completa (como una de Mochi REA): HTML, todo el CSS que la afecta con sus variables, sus componentes con props, hooks y código (original y compilado) y sus manejadores de eventos. La captura es la referencia visual.",
      "Créala como un componente propio que se vea y se comporte igual: misma estructura, medidas, colores, tipografía, estados, interacciones y animaciones, con nuestro stack. Separa los datos en props. Al terminar, compárala con la captura lado a lado (/replica-diff) y corrige hasta que coincida.",
    ],
  },
  {
    id: "recon",
    action: "Mandar a /replica-recon",
    label: "Recon",
    hint: "/replica-recon: la mapea en replica/",
    lines: (name, url) => [
      `/replica-recon la feature «${name}» de ${url}`,
      "Usa el paquete adjunto como fuente principal (HTML, CSS, componentes, estado y código). Agrégala a replica/recon.md y a replica/features.csv: sus pantallas, estados, interacciones, componentes y el modelo de datos que se infiere de sus props.",
    ],
  },
  {
    id: "diseno",
    action: "Mandar a /replica-design",
    label: "Diseño",
    hint: "/replica-design: tokens y specs",
    lines: (name, url) => [
      `/replica-design de la feature «${name}» de ${url}`,
      `Saca del paquete adjunto los tokens (colores, tipografía, espaciado, radios, sombras, animaciones) y la spec de cada componente con todos sus estados. Súmalo a replica/design. ${CLEAN_ROOM}`,
    ],
  },
  {
    id: "build",
    action: "Mandar a /replica-build",
    label: "Build",
    hint: "/replica-build: la construye en limpio",
    lines: (name, url) => [
      `/replica-build la feature «${name}» de ${url}`,
      `Constrúyela en limpio a partir del paquete adjunto, con todos sus estados e interacciones, usando replica/ si existe. Escribe cada línea de cero. ${CLEAN_ROOM} Márcala en replica/features.csv y verifícala con una captura.`,
    ],
  },
  {
    id: "paridad",
    action: "Mandar a /replica-diff",
    label: "Paridad",
    hint: "/replica-diff: compara tu versión con esta",
    lines: (name, url) => [
      `/replica-diff de la feature «${name}» de ${url}`,
      "Compara nuestra versión con el original del paquete adjunto: estructura, estados, interacciones, animaciones y estilos. Anota las diferencias en replica/parity.md y arregla las que falten.",
    ],
  },
];

const dataUrlToBlob = async (dataUrl: string) => (await fetch(dataUrl)).blob();

const closeDialog = () => {
  signalFeatureTarget.value = null;
};

// Same choices as an annotation's prompt: how much of the pack goes in, which kit, which skills the session loads.

const PACK_DETAILS: Array<{ id: PackDetail; label: string; hint: string }> = [
  { id: "Compact", label: "Compacto", hint: "Solo HTML y CSS" },
  { id: "Standard", label: "Estándar", hint: "Más variables, props, hooks y manejadores, sin código" },
  { id: "Detailed", label: "Detallado", hint: "Con el código de cada componente: el original si hay source map" },
  { id: "Forensic", label: "Forense", hint: "Todo: código original y compilado" },
];

const PACK_DETAIL_KEY = "react-scan-feature-detail-v1";

const readPackDetail = (): PackDetail => {
  const saved = localStorage.getItem(PACK_DETAIL_KEY);
  return PACK_DETAILS.some((detail) => detail.id === saved) ? (saved as PackDetail) : "Detailed";
};

const trimPack = (pack: FeaturePack, detail: PackDetail): FeaturePack => {
  if (detail === "Forensic") return pack;
  if (detail === "Compact") return { ...pack, variables: [], components: [], handlers: [] };
  if (detail === "Standard")
    return {
      ...pack,
      components: pack.components.map((component) => ({ ...component, code: "/* omitido en nivel Estándar */", original: null })),
      handlers: pack.handlers.map((handler) => ({ ...handler, code: "/* omitido en nivel Estándar */" })),
    };
  return { ...pack, components: pack.components.map((component) => (component.original ? { ...component, code: "/* ver el código original arriba */" } : component)) };
};

// Sections the "Incluye" checks can leave out; the capture travels as its own file.
const PACK_SECTIONS: Array<{ id: FeatureSection | "capture"; label: string }> = [
  { id: "html", label: "HTML" },
  { id: "css", label: "CSS" },
  { id: "variables", label: "Variables" },
  { id: "components", label: "Componentes" },
  { id: "handlers", label: "Manejadores" },
  { id: "capture", label: "Captura" },
];

// "Solo enviar": the pack goes to a session as context, without asking it to build anything yet.
const CONTEXT_LINES = (name: string, url: string) => [
  `Te paso como contexto la feature «${name}» que extraje de ${url}.`,
  "Léela entera (el paquete y la captura adjuntos) y quédate con cómo está hecha. No construyas ni cambies nada todavía: respóndeme en dos líneas qué es y espera mis instrucciones.",
];

// «Sesión temporal»: Workspaces crea un workspace propio para el pedido (bajo «Emular» en el rail) y se lo pasa.
// Ninguna sesión toma este destino por su cuenta, así que no hay carrera con la primera libre.
const TEMPORARY_SESSION = "~temporal";

const SKILL_SUGGESTIONS = ["rea", "frontend-design", "baseline-ui", "impeccable"];

const Stat = ({ value, label }: { value: number | string; label: string }) => (
  <div className="flex flex-col px-3 py-2.5 rounded-2xl bg-[#1c1c1c]">
    <span className={`text-[18px] leading-6 font-semibold tabular-nums ${value === 0 ? "text-[#f5f5f4]/35" : "text-[#f5f5f4]"}`}>{value}</span>
    <span className="text-[12px] text-[#f5f5f4]/55">{label}</span>
  </div>
);

const SkillChip = ({ name, isOn, onClick }: { name: string; isOn: boolean; onClick: () => void }) => (
  <button
    type="button"
    aria-pressed={isOn}
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 h-7 pl-2 pr-2.5 rounded-full text-[12.5px] font-medium ${isOn ? "bg-[#262626] text-[#f5f5f4]" : "bg-[#1c1c1c] text-[#f5f5f4]/55 hover:text-[#f5f5f4]"}`}
  >
    <Icon name="icon-tick-circle" size={14} style={{ color: isOn ? "#d4f36b" : undefined }} />
    {name}
  </button>
);

const FeatureDialog = ({ element }: { element: Element }) => {
  const progress = useSignal("Preparando");
  const pack = useSignal<FeaturePack | null>(null);
  const capture = useSignal<string | null>(null);
  const status = useSignal("");
  const isSending = useSignal(false);
  const sentAt = useSignal(0);
  const note = useSignal("");
  const mode = useSignal(EMULATE_MODES[0]);
  const detail = useSignal<PackDetail>(readPackDetail());
  const kitId = useSignal("");
  const skills = useSignal<Array<string>>([]);
  const catalog = useSignal<Array<string>>([]);
  const projectSkills = useSignal<Array<string>>([]);
  const withProjectSkills = useSignal(true);
  const skillQuery = useSignal<string | null>(null);
  const omitted = useSignal<Array<FeatureSection | "capture">>([]);
  const isBuild = useSignal(true);
  const destination = useSignal(TEMPORARY_SESSION);
  const agents = useSignal<Array<ClaudeAgent>>([]);

  useEffect(() => {
    let isCancelled = false;
    void captureElement(element).then((dataUrl) => {
      if (!isCancelled) capture.value = dataUrl;
    });
    buildFeaturePack(element, (step) => {
      if (!isCancelled) progress.value = step;
    })
      .then((result) => {
        if (!isCancelled) pack.value = result;
      })
      .catch((error: unknown) => {
        if (!isCancelled) progress.value = `No pude extraerla: ${error instanceof Error ? error.message : String(error)}`;
      });
    if (!signalKits.peek().length) void loadKits();
    fetchKitCatalog()
      .then((result) => {
        if (!isCancelled) catalog.value = (result.skills ?? []).map((skill) => skill.name);
      })
      .catch(() => undefined);
    fetchClaudeAgents()
      .then((claudeAgents) => {
        if (!isCancelled) agents.value = claudeAgents;
      })
      .catch(() => undefined);
    fetchProjectSkills(location.origin)
      .then((result) => {
        if (!isCancelled) projectSkills.value = result.skills;
      })
      .catch(() => undefined);
    return () => {
      isCancelled = true;
    };
  }, [element]);

  const omittedSections = new Set(omitted.value.filter((section): section is FeatureSection => section !== "capture"));
  const withCapture = !omitted.value.includes("capture");
  const markdown = pack.value ? featurePackMarkdown(trimPack(pack.value, detail.value), omittedSections) : "";
  const fileName = pack.value ? `feature-${slugOf(pack.value.name)}.md` : "feature.md";

  const toggleSkill = (name: string) => {
    skills.value = skills.value.includes(name) ? skills.value.filter((skill) => skill !== name) : [...skills.value, name];
  };
  const chooseKit = (id: string) => {
    kitId.value = id;
    skills.value = signalKits.value.find((kit) => kit.id === id)?.skills ?? [];
  };

  const copy = async () => {
    await navigator.clipboard.writeText(markdown);
    status.value = "Copiado al portapapeles";
  };
  const download = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(link.href);
    status.value = `Descargado: ${fileName}`;
  };
  const sendToClaude = async () => {
    if (!pack.value) return;
    isSending.value = true;
    status.value = "Subiendo el paquete…";
    try {
      const packPath = await uploadToLens(fileName, new Blob([markdown], { type: "text/markdown" }));
      const capturePath = capture.value && withCapture ? await uploadToLens(fileName.replace(/\.md$/, ".webp"), await dataUrlToBlob(capture.value)).catch(() => "") : "";
      const extra = note.value.trim();
      await createAnnotation({
        comment: [
          ...(isBuild.value ? mode.value.lines(pack.value.name, pack.value.url) : CONTEXT_LINES(pack.value.name, pack.value.url)),
          ...(extra ? ["", `Además: ${extra}`] : []),
          "",
          "Archivos adjuntos (léelos desde el disco):",
          `- ${packPath}`,
          ...(capturePath ? [`- ${capturePath} (captura del original)`] : []),
        ].join("\n"),
        element: `Feature extraída (${isBuild.value ? mode.value.label : "contexto"}): ${pack.value.name}`,
        elementPath: pack.value.selector,
        attributes: {
          destino: destination.value,
          enviadoEn: new Date().toISOString(),
          modoEnvio: "ahora",
          tipo: "pedido",
          ...(kitId.value && { kitId: kitId.value }),
          // The presence script loads exactly these instead of the kit's own list.
          skills: skills.value.join(","),
          ...(!withProjectSkills.value && { skillsProyecto: "no" }),
        },
      });
      sentAt.value = Date.now();
      window.setTimeout(() => {
        if (Date.now() - sentAt.peek() >= 4000) sentAt.value = 0;
      }, 4000);
      status.value = destination.value === TEMPORARY_SESSION ? "Enviado: se abre una sesión temporal en el rail, bajo «Emular»" : `Enviado a ${getDestinationLabel(destination.value)}: lo ves en la isla`;
    } catch (error) {
      status.value = `No se pudo enviar: ${error instanceof Error ? error.message : String(error)}`;
    } finally {
      isSending.value = false;
    }
  };

  const result = pack.value;
  const query = skillQuery.value?.trim().toLowerCase() ?? "";
  const skillMatches = skillQuery.value === null ? [] : catalog.value.filter((name) => !skills.value.includes(name) && name.includes(query)).slice(0, 6);
  const destinationOptions = [
    { value: TEMPORARY_SESSION, label: "Sesión temporal · nueva" },
    { value: ANY_AGENT, label: getDestinationLabel(ANY_AGENT) },
    ...agents.value.map((agent) => ({ value: agent.name, label: agent.name })),
  ];
  if (!destinationOptions.some((option) => option.value === destination.value)) destinationOptions.push({ value: destination.value, label: destination.value });
  const suggestions = [...new Set([...skills.value, ...SKILL_SUGGESTIONS])];
  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 bg-black/60"
      style={{ zIndex: OUTPUT_PREVIEW_Z_INDEX }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Extraer feature"
        className="box-border grid grid-cols-[minmax(0,1fr)_360px] gap-4 w-full max-w-[980px] max-h-[90vh] overflow-hidden p-4 rounded-3xl bg-[#121212] text-[#f5f5f4] text-[13px] shadow-2xl"
        style={{ border: "1px solid rgba(255,255,255,0.08)", fontFamily: "Inter, system-ui, sans-serif" }}
      >
        <div className="flex flex-col gap-2.5 min-w-0 min-h-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[#d4f36b] flex">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M9.00002 13C8.34002 13.33 7.79002 13.82 7.38002 14.43C7.15002 14.78 7.15002 15.22 7.38002 15.57C7.79002 16.18 8.34002 16.67 9.00002 17" />
                <path d="M15.21 13C15.87 13.33 16.42 13.82 16.83 14.43C17.06 14.78 17.06 15.22 16.83 15.57C16.42 16.18 15.87 16.67 15.21 17" />
                <path d="M9 22H15C20 22 22 20 22 15V9C22 4 20 2 15 2H9C4 2 2 4 2 9V15C2 20 4 22 9 22Z" />
                <path d="M2.22998 8.01L21.45 8" />
              </svg>
            </span>
            <span className="text-[15px] font-semibold whitespace-nowrap">Extraer feature</span>
            {result && (
              <>
                <span className="h-6 px-2 inline-flex items-center rounded-full bg-[#1c1c1c] text-[#f5f5f4]/55 text-[11.5px] font-mono truncate">{result.name}</span>
                <span className="h-6 px-2 inline-flex items-center rounded-full bg-[#1c1c1c] text-[#f5f5f4]/55 text-[12px] tabular-nums whitespace-nowrap">{result.size}</span>
              </>
            )}
          </div>

          {!result ? (
            <div className="flex items-center justify-center h-[320px] rounded-2xl bg-[#1c1c1c] text-[#f5f5f4]/55">
              <span className="lens-shimmer-text">{progress.value}…</span>
            </div>
          ) : (
            <>
              <div
                className="flex items-center justify-center h-[120px] flex-none p-2 rounded-2xl overflow-hidden"
                style={{ border: "1px solid rgba(255,255,255,0.08)", background: "repeating-conic-gradient(#1a1a1a 0 25%, #151515 0 50%) 0 0 / 16px 16px" }}
              >
                {capture.value ? <img src={capture.value} alt="" className="max-w-full max-h-full object-contain rounded" /> : <span className="text-[#f5f5f4]/35">Sin captura</span>}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <Stat value={result.css.split("\n\n").filter(Boolean).length} label="reglas CSS" />
                <Stat value={result.variables.length} label="variables" />
                <Stat value={`${Math.round(markdown.length / 1024)} KB`} label="paquete" />
                <Stat value={result.components.length} label="componentes" />
                <Stat value={result.components.filter((component) => component.original).length} label="con código original" />
                <Stat value={result.handlers.length} label="manejadores" />
              </div>
              <div className="text-[12px] text-[#f5f5f4]/35 truncate">
                {result.frameworks.join(" · ") || "Sin frameworks detectados"} · {result.selector}
              </div>
              <pre
                className="flex-1 min-h-[100px] m-0 px-3.5 py-3 overflow-auto rounded-2xl bg-[#0d0d0d] text-[11.5px] leading-[1.6] text-[#f5f5f4]/75 whitespace-pre-wrap break-words"
                style={{ border: "1px solid rgba(255,255,255,0.08)", fontFamily: "ui-monospace, 'JetBrains Mono', Menlo, monospace" }}
              >
                {markdown.slice(0, 12_000)}
                {markdown.length > 12_000 ? "\n…" : ""}
              </pre>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => void copy()} className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full bg-[#1c1c1c] font-medium hover:bg-[#262626]">
                  <Icon name="icon-copy-2" size={16} />
                  Copiar
                </button>
                <button type="button" onClick={download} className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full bg-[#1c1c1c] font-medium hover:bg-[#262626]">
                  <Icon name="icon-document-download" size={16} />
                  Descargar .md
                </button>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col gap-2 min-h-0 overflow-y-auto">
          <div className="flex items-center">
            <div className="flex gap-0.5 p-0.5 rounded-full bg-[#1c1c1c]" role="radiogroup" aria-label="Qué hacer">
              {[
                { value: true, label: "Construir" },
                { value: false, label: "Solo enviar" },
              ].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  role="radio"
                  aria-checked={isBuild.value === option.value}
                  onClick={() => {
                    isBuild.value = option.value;
                    // Construir va por defecto a una sesión temporal; el contexto, a la sesión de siempre.
                    if (option.value) destination.value = TEMPORARY_SESSION;
                    else if (destination.value === TEMPORARY_SESSION) destination.value = readSavedDestination();
                  }}
                  className={`h-7 px-3 rounded-full text-[12.5px] font-medium ${isBuild.value === option.value ? "bg-[#f5f5f4] text-[#121212]" : "text-[#f5f5f4]/55 hover:text-[#f5f5f4]"}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button type="button" aria-label="Cerrar" onClick={closeDialog} className="ml-auto flex items-center justify-center w-8 h-8 rounded-full text-[#f5f5f4]/55 hover:text-[#f5f5f4] hover:bg-white/10">
              <Icon name="icon-close-circle" size={18} />
            </button>
          </div>
          {!isBuild.value && (
            <p className="m-0 px-3 py-2.5 rounded-2xl bg-[#1c1c1c] text-[12.5px] leading-5 text-[#f5f5f4]/55 text-pretty">
              La sesión recibe el paquete como contexto y espera tus instrucciones: no construye nada.
            </p>
          )}
          <div className={isBuild.value ? "flex flex-col gap-1.5" : "hidden"} role="radiogroup" aria-label="Cómo emularla">
            {EMULATE_MODES.map((option) => {
              const isOn = mode.value.id === option.id;
              const [command, description] = option.hint.startsWith("/") ? option.hint.split(": ") : ["", option.hint];
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isOn}
                  onClick={() => {
                    mode.value = option;
                    if (option.detail) detail.value = option.detail;
                    if (option.skills) skills.value = [...new Set([...skills.value, ...option.skills])];
                  }}
                  className={`flex items-center gap-2.5 px-3 py-1.5 rounded-2xl text-left ${isOn ? "bg-[#262626]" : "bg-[#1c1c1c] hover:bg-[#262626]"}`}
                  style={isOn ? { outline: "1px solid rgba(212,243,107,0.5)" } : undefined}
                >
                  <span className="w-4 h-4 flex-none rounded-full box-border" style={{ border: isOn ? "5px solid #d4f36b" : "1.5px solid rgba(245,245,244,0.35)" }} />
                  <span className="flex flex-col min-w-0">
                    <span className="font-medium">{option.label}</span>
                    <span className="text-[12px] text-[#f5f5f4]/55 truncate">{description.charAt(0).toUpperCase() + description.slice(1)}</span>
                  </span>
                  {command && <code className="ml-auto font-mono text-[11px] text-[#f5f5f4]/35">{command}</code>}
                </button>
              );
            })}
          </div>

          <span className="mt-1 text-[12px] font-medium text-[#f5f5f4]/55">Prompt</span>
          <div className="flex gap-0.5 p-0.5 rounded-full bg-[#1c1c1c]" role="radiogroup" aria-label="Nivel de detalle">
            {PACK_DETAILS.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={detail.value === option.id}
                title={option.hint}
                onClick={() => {
                  detail.value = option.id;
                  localStorage.setItem(PACK_DETAIL_KEY, option.id);
                }}
                className={`flex-1 h-7 rounded-full text-[12.5px] font-medium ${detail.value === option.id ? "bg-[#f5f5f4] text-[#121212]" : "text-[#f5f5f4]/55 hover:text-[#f5f5f4]"}`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-[#f5f5f4]/35">Incluye</span>
          <div className="flex flex-wrap gap-1" aria-label="Incluye">
            {PACK_SECTIONS.map((section) => (
              <SkillChip
                key={section.id}
                name={section.label}
                isOn={!omitted.value.includes(section.id)}
                onClick={() => {
                  omitted.value = omitted.value.includes(section.id) ? omitted.value.filter((id) => id !== section.id) : [...omitted.value, section.id];
                }}
              />
            ))}
          </div>
          <span className="text-[11px] text-[#f5f5f4]/35">Kit y skills</span>
          <LensSelect
            ariaLabel="Kit"
            prefix="Kit"
            value={kitId.value}
            onChange={chooseKit}
            options={[{ value: "", label: "El de los pedidos" }, ...signalKits.value.map((kit) => ({ value: kit.id, label: kit.nombre }))]}
          />
          <div className="flex flex-wrap gap-1">
            {suggestions.map((name) => (
              <SkillChip key={name} name={name} isOn={skills.value.includes(name)} onClick={() => toggleSkill(name)} />
            ))}
            {skillQuery.value === null ? (
              <button
                type="button"
                onClick={() => {
                  skillQuery.value = "";
                }}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[12.5px] font-medium text-[#f5f5f4]/55 hover:text-[#f5f5f4]"
                style={{ border: "1px dashed rgba(255,255,255,0.15)" }}
              >
                <Icon name="icon-add" size={14} />
                Skill
              </button>
            ) : (
              <input
                ref={(input) => input?.focus()}
                value={skillQuery.value}
                onInput={(event) => {
                  skillQuery.value = event.currentTarget.value;
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape") skillQuery.value = null;
                  if (event.key === "Enter" && skillMatches[0]) {
                    toggleSkill(skillMatches[0]);
                    skillQuery.value = null;
                  }
                }}
                onBlur={() => {
                  window.setTimeout(() => {
                    skillQuery.value = null;
                  }, 150);
                }}
                placeholder="Buscar skill…"
                className="h-7 w-[140px] px-2.5 rounded-full bg-[#1c1c1c] text-[12.5px] text-[#f5f5f4] outline-none"
              />
            )}
          </div>
          {skillMatches.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {skillMatches.map((name) => (
                <SkillChip
                  key={name}
                  name={name}
                  isOn={false}
                  onClick={() => {
                    toggleSkill(name);
                    skillQuery.value = null;
                  }}
                />
              ))}
            </div>
          )}
          {projectSkills.value.length > 0 && (
            <button
              type="button"
              role="switch"
              aria-checked={withProjectSkills.value}
              title={projectSkills.value.join(", ")}
              onClick={() => {
                withProjectSkills.value = !withProjectSkills.value;
              }}
              className="flex items-center gap-2 text-left"
            >
              <span className={`relative w-[30px] h-[18px] flex-none rounded-full ${withProjectSkills.value ? "bg-[#d4f36b]" : "bg-[#262626]"}`}>
                <span
                  className={`absolute top-0.5 w-3.5 h-3.5 rounded-full ${withProjectSkills.value ? "right-0.5 bg-[#1a1f05]" : "left-0.5 bg-[#f5f5f4]/35"}`}
                />
              </span>
              <span className="text-[12.5px] text-[#f5f5f4]/55">Sumar las skills de este proyecto</span>
              <span className="ml-auto text-[12px] text-[#f5f5f4]/35 tabular-nums">+{projectSkills.value.length}</span>
            </button>
          )}
          <LensSelect
            ariaLabel="Sesión de destino"
            prefix="Para"
            value={destination.value}
            onChange={(value) => {
              destination.value = value;
            }}
            options={destinationOptions}
          />
          <textarea
            value={note.value}
            onInput={(event) => {
              note.value = event.currentTarget.value;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) void sendToClaude();
            }}
            rows={2}
            placeholder="Para Claude (opcional): dónde ponerla, qué cambiar…"
            className="box-border w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl bg-[#1c1c1c] text-[13px] text-[#f5f5f4] placeholder:text-[#f5f5f4]/35 outline-none resize-none"
          />
          <button
            type="button"
            disabled={isSending.value || !result}
            onClick={() => void sendToClaude()}
            className="sticky bottom-0 flex-none inline-flex items-center justify-center gap-2 h-11 rounded-full bg-[#d4f36b] text-[#1a1f05] font-semibold hover:bg-[#ddf683] disabled:opacity-50"
          >
            <Icon name={sentAt.value ? "icon-tick-circle" : isBuild.value ? "icon-magic-star" : "icon-send-2"} size={16} />
            {isSending.value ? "Enviando…" : sentAt.value ? "Enviado" : isBuild.value ? mode.value.action : "Enviar a la sesión"}
          </button>
          {status.value && (
            <span
              role="status"
              className={`px-1 text-[12px] leading-4 text-pretty ${status.value.startsWith("No se pudo") ? "text-[#f87171]" : "text-[#f5f5f4]/55"}`}
            >
              {status.value}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export const FeatureExtractor = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (!shadowRoot) return null;
  const target = signalFeatureTarget.value;
  if (target) return createPortal(<FeatureDialog element={target} />, shadowRoot);
  if (signalFeaturePicker.value) return createPortal(<FeaturePicker />, shadowRoot);
  return null;
};

// Toolbar button: Iconsax "code" (linear), like the other tools' strokes. `isCompact` is the island's round one.
export const FeatureButton = (props: { isCompact?: boolean }) => (
  <div className="h-full flex items-center justify-center">
    <button
      type="button"
      id={props.isCompact ? undefined : "react-scan-extract-feature"}
      title="Extraer feature: su HTML, CSS y código para copiarla o emularla"
      aria-label="Extraer feature"
      onClick={() => {
        signalFeaturePicker.value = !signalFeaturePicker.value;
      }}
      className={
        props.isCompact
          ? "flex items-center justify-center w-7 h-7 rounded-full hover:bg-white/10"
          : "button flex items-center justify-center h-full pl-2.5 pr-2.5"
      }
      style={{ color: signalFeaturePicker.value || signalFeatureTarget.value ? "#d4f36b" : props.isCompact ? undefined : "#999" }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9.00002 13C8.34002 13.33 7.79002 13.82 7.38002 14.43C7.15002 14.78 7.15002 15.22 7.38002 15.57C7.79002 16.18 8.34002 16.67 9.00002 17" />
        <path d="M15.21 13C15.87 13.33 16.42 13.82 16.83 14.43C17.06 14.78 17.06 15.22 16.83 15.57C16.42 16.18 15.87 16.67 15.21 17" />
        <path d="M9 22H15C20 22 22 20 22 15V9C22 4 20 2 15 2H9C4 2 2 4 2 9V15C2 20 4 22 9 22Z" />
        <path d="M2.22998 8.01L21.45 8" />
      </svg>
    </button>
  </div>
);
