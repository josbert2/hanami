import type { Ref } from "react";
import { undoEdgeToast } from "./edgenotes-actions";
import { useEdgeNotesStore } from "./edgenotes-store";

interface EdgeToastProps {
  ref: Ref<HTMLDivElement>;
}

export const EdgeToast = ({ ref }: EdgeToastProps) => {
  const toast = useEdgeNotesStore((state) => state.toast);
  const isShown = useEdgeNotesStore((state) => state.isToastShown);
  const isHidden = useEdgeNotesStore((state) => state.isToastHidden);
  const side = useEdgeNotesStore((state) => state.settings.side);
  return (
    <div ref={ref} className={isShown ? "en-toast show" : "en-toast"} hidden={isHidden} data-side={side}>
      <span>{toast?.text}</span>
      <button type="button" onClick={undoEdgeToast}>
        Deshacer
      </button>
    </div>
  );
};
