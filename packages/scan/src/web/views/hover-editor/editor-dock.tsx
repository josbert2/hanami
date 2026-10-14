import { useSignal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { useEffect, useMemo } from "preact/hooks";
import { Icon } from "~web/components/icon";
import {
  EDITOR_DOCK_BOTTOM_PX,
  EDITOR_DOCK_FEEDBACK_MS,
  EDITOR_DOCK_PANEL_MAX_HEIGHT_VH,
  EDITOR_DOCK_PANEL_WIDTH_PX,
} from "~web/constants";
import { editorCommands, signalEditorTarget, signalEditorZoom, signalIsEditorLocked, signalIsInspectPaused, signalIsPlaying } from "~web/state";
import { rgbToHex } from "~web/utils/color";
import { describeElement } from "~web/utils/describe-element";
import { formatEditsAsCss } from "~web/utils/format-style-edits";
import { cn } from "~web/utils/helpers";
import { collectPageAssets, collectPageColors } from "~web/utils/page-assets";
import {
  type StyleEdit,
  getStyleEdits,
  resetStyleEdits,
  signalStyleEditsVersion,
} from "~web/utils/style-edits";
import { getEyeDropper } from "./color-picker";
import { DockRuler } from "./dock-ruler";
import { DomNavigator } from "./dom-navigator";

type DockPanelId = "changes" | "navigator" | "assets" | "palette" | "more";

interface DockButtonProps {
  title: string;
  icon: string;
  isActive?: boolean;
  badge?: number;
  onClick: () => void;
}

interface DockPanelProps {
  title: string;
  onClose: () => void;
  footer?: ComponentChildren;
  children: ComponentChildren;
}

interface PanelActionsProps {
  onCopy: (text: string) => void;
}

interface EditGroup {
  element: HTMLElement;
  edits: Array<StyleEdit>;
}

interface ShortcutRow {
  keys: string;
  description: string;
}

const PANEL_TITLES: Record<DockPanelId, string> = {
  changes: "Cambios CSS",
  navigator: "Navegador HTML",
  assets: "Recursos",
  palette: "Paleta de colores",
  more: "Atajos",
};

const SHORTCUTS: Array<ShortcutRow> = [
  { keys: "Shift", description: "Pausar / seguir inspeccionando" },
  { keys: "↑ / ↓", description: "Elemento padre / hijo" },
  { keys: "Alt + rueda", description: "Subir o bajar por lo que hay bajo el cursor" },
  { keys: "Espacio", description: "Fijar el elemento y editarlo" },
  { keys: "Esc", description: "Cerrar el editor o la regla" },
  { keys: "Ctrl+Shift+F", description: "Anotar para agentes" },
];

const FEEDBACK_PREVIEW_CHARS = 40;
const dockSurface = "bg-black shadow-lg";
const dockBorder = { border: "1px solid #222" };

const groupEditsByElement = (styleEdits: Array<StyleEdit>) => {
  const groups = new Map<HTMLElement, Array<StyleEdit>>();
  for (const styleEdit of styleEdits) {
    groups.set(styleEdit.element, [...(groups.get(styleEdit.element) ?? []), styleEdit]);
  }
  return Array.from(groups, ([element, edits]): EditGroup => ({ element, edits }));
};

const DockButton = ({ title, icon, isActive = false, badge = 0, onClick }: DockButtonProps) => (
  <button
    type="button"
    title={title}
    onClick={onClick}
    className="button relative flex items-center justify-center h-full px-2.5"
    style={{ color: isActive ? "#8e61e3" : "#999" }}
  >
    <Icon name={icon} size={16} />
    {badge > 0 && (
      <span className="absolute top-1 right-1 min-w-3.5 h-3.5 px-1 rounded-full bg-[#8e61e3] text-white text-[9px] leading-[14px] text-center">
        {badge}
      </span>
    )}
  </button>
);

const DockDivider = () => <div className="w-px my-2.5 bg-[#333]" />;

const DockPanel = ({ title, onClose, footer, children }: DockPanelProps) => (
  <div
    className={cn("flex flex-col mb-2 rounded-lg text-white text-[12px] overflow-hidden", dockSurface)}
    style={{
      ...dockBorder,
      width: EDITOR_DOCK_PANEL_WIDTH_PX,
      maxHeight: `${EDITOR_DOCK_PANEL_MAX_HEIGHT_VH}vh`,
    }}
  >
    <div className="flex items-center justify-between h-10 pl-3 pr-1.5 shrink-0 border-b border-[#1a1a1a]">
      <span className="font-medium">{title}</span>
      <button
        type="button"
        title="Cerrar panel"
        onClick={onClose}
        className="flex items-center justify-center w-7 h-7 rounded-md text-[#999] hover:text-white hover:bg-white/10"
      >
        <Icon name="icon-close" size={13} />
      </button>
    </div>
    <div className="flex-1 min-h-0 overflow-y-auto p-2" style={{ scrollbarWidth: "thin" }}>
      {children}
    </div>
    {footer && (
      <div className="flex items-center gap-2 p-2 shrink-0 border-t border-[#1a1a1a]">{footer}</div>
    )}
  </div>
);

const ChangesPanelContent = () => {
  signalStyleEditsVersion.value;
  const editGroups = groupEditsByElement(getStyleEdits());
  if (editGroups.length === 0) {
    return (
      <p className="px-2 py-6 text-center text-[#777]">
        Todavía no hay cambios. Edita un elemento y aparecerán aquí.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {editGroups.map((editGroup, groupIndex) => (
        <div key={groupIndex} className="rounded-lg bg-[#111] p-2" style={dockBorder}>
          <button
            type="button"
            title="Seleccionar este elemento"
            onClick={() => editorCommands.selectElement(editGroup.element)}
            className="mb-1 text-[#82aaff] hover:underline truncate max-w-full"
          >
            {describeElement(editGroup.element)}
          </button>
          {editGroup.edits.map((styleEdit, editIndex) => (
            <div key={editIndex} className="flex gap-1 font-mono text-[11px] leading-5">
              <span className="text-[#c792ea] shrink-0">{styleEdit.property}:</span>
              <span className="text-[#ddd] truncate">{styleEdit.value}</span>
              {(styleEdit.media || styleEdit.state) && (
                <span className="ml-auto shrink-0 text-[#777]">
                  {styleEdit.state ?? ""} {styleEdit.media ? "@media" : ""}
                </span>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};

const AssetsPanelContent = ({ onCopy }: PanelActionsProps) => {
  const pageAssets = useMemo(collectPageAssets, []);
  const assetSizes = useSignal<Record<string, string>>({});
  if (pageAssets.length === 0) {
    return <p className="px-2 py-6 text-center text-[#777]">No encontré imágenes en la página.</p>;
  }
  return (
    <div className="grid grid-cols-3 gap-2">
      {pageAssets.map((pageAsset) => (
        <div
          key={pageAsset.url}
          className="flex flex-col rounded-lg bg-[#111] overflow-hidden"
          style={dockBorder}
        >
          <div
            className="flex items-center justify-center h-20 p-1.5"
            style={{
              background: "repeating-conic-gradient(#1c1c1c 0% 25%, #141414 0% 50%) 50% / 12px 12px",
            }}
          >
            <img
              src={pageAsset.url}
              alt=""
              className="max-w-full max-h-full object-contain"
              onLoad={(event) => {
                const image = event.currentTarget;
                assetSizes.value = {
                  ...assetSizes.value,
                  [pageAsset.url]: `${image.naturalWidth} × ${image.naturalHeight}`,
                };
              }}
            />
          </div>
          <div className="px-1.5 pt-1 text-[10px] text-[#ccc] truncate" title={pageAsset.name}>
            {pageAsset.name}
          </div>
          <div className="px-1.5 text-[10px] text-[#666]">
            {assetSizes.value[pageAsset.url] ?? "…"}
          </div>
          <div className="flex gap-1 p-1.5 pt-1">
            <a
              href={pageAsset.url}
              download={pageAsset.name}
              target="_blank"
              rel="noreferrer noopener"
              title="Guardar"
              className="flex flex-1 items-center justify-center h-6 rounded bg-[#1e1e1e] text-[#bbb] hover:text-white"
            >
              <Icon name="icon-download" size={12} />
            </a>
            <button
              type="button"
              title="Copiar URL"
              onClick={() => onCopy(pageAsset.url)}
              className="flex flex-1 items-center justify-center h-6 rounded bg-[#1e1e1e] text-[#bbb] hover:text-white"
            >
              <Icon name="icon-copy" size={12} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

const PalettePanelContent = ({ onCopy }: PanelActionsProps) => {
  const pageColors = useMemo(collectPageColors, []);
  const selectedColor = useSignal<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-10 gap-1.5">
        {pageColors.map((pageColor) => (
          <button
            key={pageColor.value}
            type="button"
            title={`${pageColor.value} · ${pageColor.count} usos`}
            onClick={() => {
              selectedColor.value = pageColor.value;
              const isTranslucent = pageColor.value.startsWith("rgba");
              onCopy(isTranslucent ? pageColor.value : rgbToHex(pageColor.value));
            }}
            className={cn(
              "aspect-square rounded-md transition-transform hover:scale-110",
              selectedColor.value === pageColor.value && "ring-2 ring-[#8e61e3]",
            )}
            style={{ background: pageColor.value, border: "1px solid rgba(255, 255, 255, 0.12)" }}
          />
        ))}
      </div>
      {selectedColor.value && (
        <div className="flex items-center gap-2 px-1">
          <span
            className="w-6 h-6 rounded-md shrink-0"
            style={{ background: selectedColor.value, border: "1px solid #333" }}
          />
          <span className="font-mono text-[11px]">
            {rgbToHex(selectedColor.value)} · {selectedColor.value}
          </span>
        </div>
      )}
    </div>
  );
};

const MorePanelContent = () => (
  <div className="flex flex-col gap-1">
    {SHORTCUTS.map((shortcut) => (
      <div
        key={shortcut.keys}
        className="flex items-center justify-between gap-3 px-2 h-8 rounded hover:bg-white/5"
      >
        <span className="text-[#ccc]">{shortcut.description}</span>
        <kbd className="px-1.5 rounded bg-[#1e1e1e] text-[11px] text-[#999] font-mono">
          {shortcut.keys}
        </kbd>
      </div>
    ))}
  </div>
);

const ZOOM_LEVELS = [1, 1.5, 2, 3];
const nextZoom = (zoom: number) => ZOOM_LEVELS[(ZOOM_LEVELS.indexOf(zoom) + 1) % ZOOM_LEVELS.length] ?? 1;

// The page bigger around the chosen element: <body> zooms (Lens lives outside it, so its panels keep their size) and
// the element is brought to the middle. Closing the editor puts the page back as it was.
const useEditorZoom = () => {
  const zoom = signalEditorZoom.value;
  useEffect(() => {
    document.body.style.zoom = zoom === 1 ? "" : String(zoom);
    signalEditorTarget.peek()?.element.scrollIntoView({ block: "center", inline: "center" });
  }, [zoom]);
  useEffect(
    () => () => {
      document.body.style.zoom = "";
      signalEditorZoom.value = 1;
    },
    [],
  );
  return zoom;
};

export const EditorDock = () => {
  const zoom = useEditorZoom();
  const openPanel = useSignal<DockPanelId | null>(null);
  const isRulerActive = useSignal(false);
  const feedback = useSignal<string | null>(null);
  signalStyleEditsVersion.value;
  const changesCount = getStyleEdits().length;
  const EyeDropper = getEyeDropper();

  const showFeedback = (message: string) => {
    feedback.value = message;
    setTimeout(() => {
      if (feedback.peek() === message) feedback.value = null;
    }, EDITOR_DOCK_FEEDBACK_MS);
  };

  const copyText = (text: string) => {
    const preview =
      text.length > FEEDBACK_PREVIEW_CHARS ? `${text.slice(0, FEEDBACK_PREVIEW_CHARS)}…` : text;
    navigator.clipboard.writeText(text).then(
      () => showFeedback(`Copiado: ${preview}`),
      () => showFeedback("No se pudo copiar"),
    );
  };

  const togglePanel = (panelId: DockPanelId) => {
    openPanel.value = openPanel.value === panelId ? null : panelId;
  };

  const pickColor = async () => {
    if (!EyeDropper) {
      showFeedback("Este navegador no soporta el cuentagotas");
      return;
    }
    try {
      const result = await new EyeDropper().open();
      copyText(result.sRGBHex);
    } catch {
      // HACK: the eyedropper rejects when the user cancels with Esc; nothing to report.
    }
  };

  const panelId = openPanel.value;
  const panelFooter =
    panelId === "changes" && changesCount > 0 ? (
      <>
        <button
          type="button"
          onClick={() => copyText(formatEditsAsCss(getStyleEdits()))}
          className="flex flex-1 items-center justify-center gap-1.5 h-9 rounded-lg bg-[#8e61e3] hover:bg-[#9d74ea] text-white"
        >
          <Icon name="icon-copy" size={13} />
          Copiar CSS
        </button>
        <button
          type="button"
          onClick={() => {
            resetStyleEdits();
            showFeedback("Cambios restablecidos");
          }}
          className="flex items-center justify-center h-9 px-3 rounded-lg bg-[#1e1e1e] hover:bg-[#262626] text-[#ccc]"
        >
          Restablecer
        </button>
      </>
    ) : undefined;

  const isPaused = signalIsInspectPaused.value;

  return (
    <>
      {isRulerActive.value && (
        <DockRuler
          onClose={() => {
            isRulerActive.value = false;
          }}
        />
      )}
      <div
        className="fixed inset-x-0 z-[124124124126] flex flex-col items-center pointer-events-none font-mono [&>*]:pointer-events-auto"
        style={{ bottom: EDITOR_DOCK_BOTTOM_PX }}
      >
        {panelId && (
          <DockPanel
            title={PANEL_TITLES[panelId]}
            onClose={() => {
              openPanel.value = null;
            }}
            footer={panelFooter}
          >
            {panelId === "changes" && <ChangesPanelContent />}
            {panelId === "navigator" && <DomNavigator />}
            {panelId === "assets" && <AssetsPanelContent onCopy={copyText} />}
            {panelId === "palette" && <PalettePanelContent onCopy={copyText} />}
            {panelId === "more" && <MorePanelContent />}
          </DockPanel>
        )}
        {feedback.value && (
          <div
            className="mb-2 px-3 py-1.5 rounded-lg bg-[#0a0a0a] text-[12px] text-[#7ee2b8] shadow-lg"
            style={dockBorder}
          >
            {feedback.value}
          </div>
        )}
        <div className={cn("flex items-stretch h-9 rounded-lg text-[13px]", dockSurface)}>
            <DockButton
              title={isPaused ? "Seguir inspeccionando (Shift)" : "Pausar inspección (Shift)"}
              icon={isPaused ? "icon-play" : "icon-pause"}
              isActive={isPaused}
              onClick={() => {
                signalIsInspectPaused.value = !isPaused;
              }}
            />
            <DockButton
              title={signalIsEditorLocked.value ? "Desbloquear la selección (L)" : "Bloquear la selección: los clics no cambian de elemento (L)"}
              icon={signalIsEditorLocked.value ? "icon-lock" : "icon-lock-open"}
              isActive={signalIsEditorLocked.value}
              onClick={() => {
                signalIsEditorLocked.value = !signalIsEditorLocked.value;
              }}
            />
            <DockButton
              title={zoom === 1 ? "Zoom: acercar el elemento" : `Zoom ${zoom}× · clic para ${nextZoom(zoom) === 1 ? "volver a 1×" : `${nextZoom(zoom)}×`}`}
              icon="icon-zoom-in"
              isActive={zoom !== 1}
              badge={zoom === 1 ? 0 : zoom}
              onClick={() => {
                signalEditorZoom.value = nextZoom(zoom);
              }}
            />
          <DockDivider />
            <DockButton
              title="Cambios CSS"
              icon="icon-wand"
              badge={changesCount}
              isActive={panelId === "changes"}
              onClick={() => togglePanel("changes")}
            />
          <DockDivider />
            <DockButton
              title="Navegador HTML"
              icon="icon-layers"
              isActive={panelId === "navigator"}
              onClick={() => togglePanel("navigator")}
            />
            <DockButton
              title="Recursos"
              icon="icon-images"
              isActive={panelId === "assets"}
              onClick={() => togglePanel("assets")}
            />
            <DockButton
              title="Regla (Esc para cerrar)"
              icon="icon-ruler"
              isActive={isRulerActive.value}
              onClick={() => {
                openPanel.value = null;
                isRulerActive.value = !isRulerActive.value;
              }}
            />
            <DockButton
              title="Paleta de colores"
              icon="icon-palette"
              isActive={panelId === "palette"}
              onClick={() => togglePanel("palette")}
            />
            <DockButton title="Cuentagotas" icon="icon-pipette" onClick={pickColor} />
            <DockButton
              title="Más"
              icon="icon-ellipsis"
              isActive={panelId === "more"}
              onClick={() => togglePanel("more")}
            />
          <DockDivider />
            <DockButton
              title="Cerrar el editor"
              icon="icon-power"
              onClick={() => {
                signalIsPlaying.value = false;
              }}
            />
        </div>
      </div>
    </>
  );
};
