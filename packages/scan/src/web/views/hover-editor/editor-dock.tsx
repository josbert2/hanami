import { useSignal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { useEffect, useMemo } from "preact/hooks";
import { Icon } from "~web/components/icon";
import {
  EDITOR_DOCK_BOTTOM_PX,
  HOVER_EDITOR_OUTLINE_COLOR,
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
import { DockButton, DockDivider } from "./dock-button";
import { DomNavigator } from "./dom-navigator";

type DockPanelId = "changes" | "navigator" | "assets" | "palette" | "more";

interface DockFeedback {
  message: string;
  isError: boolean;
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

const groupEditsByElement = (styleEdits: Array<StyleEdit>) => {
  const groups = new Map<HTMLElement, Array<StyleEdit>>();
  for (const styleEdit of styleEdits) {
    groups.set(styleEdit.element, [...(groups.get(styleEdit.element) ?? []), styleEdit]);
  }
  return Array.from(groups, ([element, edits]): EditGroup => ({ element, edits }));
};

const DockPanel = ({ title, onClose, footer, children }: DockPanelProps) => (
  <div
    className="lens-dock-panel"
    style={{ width: EDITOR_DOCK_PANEL_WIDTH_PX, maxHeight: `${EDITOR_DOCK_PANEL_MAX_HEIGHT_VH}vh` }}
  >
    <div className="lens-dock-panel-head">
      <span>{title}</span>
      <button type="button" aria-label="Cerrar panel" title="Cerrar panel" onClick={onClose} className="lens-dock-btn">
        <Icon name="icon-close" size={13} />
      </button>
    </div>
    <div className="flex-1 min-h-0 overflow-y-auto p-2" style={{ scrollbarWidth: "thin" }}>
      {children}
    </div>
    {footer && <div className="lens-dock-panel-foot">{footer}</div>}
  </div>
);

const ChangesPanelContent = () => {
  signalStyleEditsVersion.value;
  const editGroups = groupEditsByElement(getStyleEdits());
  if (editGroups.length === 0) {
    return (
      <p className="lens-dock-empty">Todavía no hay cambios. Edita un elemento y aparecerán aquí.</p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {editGroups.map((editGroup, groupIndex) => (
        <div key={groupIndex} className="lens-dock-group">
          <button
            type="button"
            title="Seleccionar este elemento"
            onClick={() => editorCommands.selectElement(editGroup.element)}
            className="lens-dock-group-link"
          >
            {describeElement(editGroup.element)}
          </button>
          {editGroup.edits.map((styleEdit, editIndex) => (
            <div key={editIndex} className="lens-dock-prop">
              <span className="lens-dock-prop-key">{styleEdit.property}:</span>
              <span className="lens-dock-prop-value">{styleEdit.value}</span>
              {(styleEdit.media || styleEdit.state) && (
                <span className="lens-dock-prop-state">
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
    return <p className="lens-dock-empty">No encontré imágenes en la página.</p>;
  }
  return (
    <div className="grid grid-cols-3 gap-2">
      {pageAssets.map((pageAsset) => (
        <div
          key={pageAsset.url}
          className="flex flex-col rounded-[10px] overflow-hidden bg-white/[0.03] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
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
              className="flex flex-1 items-center justify-center h-6 rounded-md bg-white/[0.06] text-[#a3a3a3] hover:text-white"
            >
              <Icon name="icon-download" size={12} />
            </a>
            <button
              type="button"
              title="Copiar URL"
              onClick={() => onCopy(pageAsset.url)}
              className="flex flex-1 items-center justify-center h-6 rounded-md bg-white/[0.06] text-[#a3a3a3] hover:text-white"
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
              selectedColor.value === pageColor.value && "ring-2 ring-[var(--lh-accent)] ring-offset-2 ring-offset-[#161616]",
            )}
            style={{ background: pageColor.value, border: "1px solid rgba(255, 255, 255, 0.12)" }}
          />
        ))}
      </div>
      {selectedColor.value && (
        <div className="flex items-center gap-2 px-1">
          <span
            className="w-6 h-6 rounded-md shrink-0"
            style={{ background: selectedColor.value, border: "1px solid rgba(255, 255, 255, 0.12)" }}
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
        <span className="text-[#d6d6d6]">{shortcut.description}</span>
        <kbd className="px-1.5 rounded-md bg-white/[0.08] text-[11px] text-[#d6d6d6] font-mono">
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
  const feedback = useSignal<DockFeedback | null>(null);
  signalStyleEditsVersion.value;
  const changesCount = getStyleEdits().length;
  const EyeDropper = getEyeDropper();

  const showFeedback = (message: string, isError = false) => {
    const nextFeedback = { message, isError };
    feedback.value = nextFeedback;
    setTimeout(() => {
      if (feedback.peek() === nextFeedback) feedback.value = null;
    }, EDITOR_DOCK_FEEDBACK_MS);
  };

  const copyText = (text: string) => {
    const preview =
      text.length > FEEDBACK_PREVIEW_CHARS ? `${text.slice(0, FEEDBACK_PREVIEW_CHARS)}…` : text;
    navigator.clipboard.writeText(text).then(
      () => showFeedback(`Copiado: ${preview}`),
      () => showFeedback("No se pudo copiar", true),
    );
  };

  const togglePanel = (panelId: DockPanelId) => {
    openPanel.value = openPanel.value === panelId ? null : panelId;
  };

  const pickColor = async () => {
    if (!EyeDropper) {
      showFeedback("Este navegador no soporta el cuentagotas", true);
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
          className="lens-dock-action is-pri"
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
          className="lens-dock-action"
        >
          Restablecer
        </button>
      </>
    ) : undefined;

  const isPaused = signalIsInspectPaused.value;
  const isLocked = signalIsEditorLocked.value;
  const targetElement = signalEditorTarget.value?.element;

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
        className="lens-dock fixed inset-x-0 z-[124124124126] flex justify-center pointer-events-none"
        style={{ bottom: EDITOR_DOCK_BOTTOM_PX, "--dock-outline": HOVER_EDITOR_OUTLINE_COLOR }}
      >
        <div className="flex flex-col items-end gap-2 [&>*]:pointer-events-auto">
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
            <div className={cn("lens-dock-toast", feedback.value.isError && "is-error")}>
              <Icon name={feedback.value.isError ? "icon-close" : "icon-check"} size={14} />
              <span>{feedback.value.message}</span>
            </div>
          )}
          <div className="lens-dock-bar">
            <DockButton
              title={isPaused ? "Seguir inspeccionando" : "Pausar inspección"}
              icon={isPaused ? "icon-play" : "icon-pause"}
              shortcut="Shift"
              tipAlign="start"
              isActive={isPaused}
              onClick={() => {
                signalIsInspectPaused.value = !isPaused;
              }}
            />
            <span className="lens-dock-chip">
              <span className="lens-dock-chip-dot" />
              <span className={cn("lens-dock-chip-name", !targetElement && "is-empty")} title={targetElement ? describeElement(targetElement) : undefined}>
                {targetElement ? describeElement(targetElement) : "Sin selección"}
              </span>
              <DockButton
                title={isLocked ? "Desbloquear la selección" : "Bloquear la selección"}
                hint={isLocked ? undefined : "Los clics no cambian de elemento"}
                icon={isLocked ? "icon-lock" : "icon-lock-open"}
                shortcut="L"
                isActive={isLocked}
                onClick={() => {
                  signalIsEditorLocked.value = !isLocked;
                }}
              />
            </span>
            <DockButton
              title={zoom === 1 ? "Zoom" : `Zoom ${zoom}×`}
              hint={nextZoom(zoom) === 1 ? "Clic para volver a 1×" : `Clic para ${nextZoom(zoom)}×`}
              icon="icon-zoom-in"
              isActive={zoom !== 1}
              className={zoom === 1 ? undefined : "is-text"}
              onClick={() => {
                signalEditorZoom.value = nextZoom(zoom);
              }}
            >
              {zoom !== 1 && <span className="lens-dock-reading">{zoom}×</span>}
            </DockButton>
            <DockDivider />
            <DockButton
              title="Regla"
              hint="Arrastra para medir"
              icon="icon-ruler"
              shortcut="Esc"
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
            <DockButton title="Cuentagotas" hint="Copia el color" icon="icon-pipette" onClick={pickColor} />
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
              title="Cambios CSS"
              icon="icon-wand"
              className="is-text"
              isActive={panelId === "changes"}
              onClick={() => togglePanel("changes")}
            >
              <span>Cambios</span>
              {changesCount > 0 && <span className="lens-dock-count">{changesCount}</span>}
            </DockButton>
            <DockDivider />
            <DockButton
              title="Atajos"
              icon="icon-ellipsis"
              isActive={panelId === "more"}
              onClick={() => togglePanel("more")}
            />
            <DockButton
              title="Cerrar el editor"
              icon="icon-power"
              tipAlign="end"
              onClick={() => {
                signalIsPlaying.value = false;
              }}
            />
          </div>
        </div>
      </div>
    </>
  );
};
