import { HandToolIcon, LockIcon, MinusIcon, PlusIcon, RedoIcon, ResetIcon, SelectToolIcon, UndoIcon } from "./knowledge-icons";
import { PERCENT } from "./knowledge-constants";
import type { CanvasTool } from "./knowledge-types";

interface KnowledgeToolbarProps {
  tool: CanvasTool;
  isLocked: boolean;
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  onTool: (tool: CanvasTool) => void;
  onZoom: (direction: "in" | "out") => void;
  onFit: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleLock: () => void;
  onReset: () => void;
}

export const KnowledgeToolbar = ({ tool, isLocked, zoom, canUndo, canRedo, onTool, onZoom, onFit, onUndo, onRedo, onToggleLock, onReset }: KnowledgeToolbarProps) => (
  <div className="ktoolbar" role="toolbar" aria-label="Lienzo">
    <button type="button" data-kaction="select" aria-pressed={tool === "select"} aria-label="Seleccionar y mover" onClick={() => onTool("select")}>
      <SelectToolIcon />
    </button>
    <button type="button" data-kaction="hand" aria-pressed={tool === "hand"} aria-label="Mover el lienzo" onClick={() => onTool("hand")}>
      <HandToolIcon />
    </button>
    <i className="ktoolbar-sep"></i>
    <button type="button" data-kaction="zoom-out" aria-label="Alejar" onClick={() => onZoom("out")}>
      <MinusIcon />
    </button>
    <button type="button" data-kaction="fit" className="kzoom" id="kzoom" title="Ajustar a la vista" onClick={onFit}>
      {`${Math.round(zoom * PERCENT)}%`}
    </button>
    <button type="button" data-kaction="zoom-in" aria-label="Acercar" onClick={() => onZoom("in")}>
      <PlusIcon sizePx={15} />
    </button>
    <i className="ktoolbar-sep"></i>
    <button type="button" data-kaction="undo" id="kundo" aria-label="Deshacer" disabled={!canUndo} onClick={onUndo}>
      <UndoIcon />
    </button>
    <button type="button" data-kaction="redo" id="kredo" aria-label="Rehacer" disabled={!canRedo} onClick={onRedo}>
      <RedoIcon />
    </button>
    <i className="ktoolbar-sep"></i>
    <button type="button" data-kaction="lock" aria-pressed={isLocked} aria-label="Bloquear tarjetas" onClick={onToggleLock}>
      <LockIcon />
    </button>
    <button type="button" data-kaction="reset" aria-label="Ordenar de nuevo" title="Ordenar de nuevo" onClick={onReset}>
      <ResetIcon />
    </button>
  </div>
);
