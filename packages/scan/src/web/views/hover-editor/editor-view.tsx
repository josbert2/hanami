import { restoreEditorPanelSide } from "~web/utils/editor-panel-side";
import { signalEditorTarget, signalIsElementPinned, signalWidgetViews } from "~web/state";
import { DesignPanel } from "./design-panel";

export const closeEditorView = () => {
  signalIsElementPinned.value = false;
  restoreEditorPanelSide();
  if (signalWidgetViews.peek().view === "editor") signalWidgetViews.value = { view: "none" };
};

export const EditorView = () => {
  const editorTarget = signalEditorTarget.value;

  if (!editorTarget || !signalIsElementPinned.value) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-center text-[12px] text-[#888]">
        Pon play y haz click en un elemento de la página para editarlo aquí.
      </div>
    );
  }

  return (
    <DesignPanel
      element={editorTarget.element}
      box={editorTarget.box}
      isEmbedded
      onClose={closeEditorView}
    />
  );
};
