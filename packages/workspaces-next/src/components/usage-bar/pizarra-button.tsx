import { Whiteboard } from "kubai-icons-react";
import { useGoToView } from "@/hooks/use-go-to-view";

// «Pizarra» in the usage bar, next to the lofi player: opens the workspace's whiteboards (views/pizarra).
export const PizarraButton = () => {
  const goToView = useGoToView();
  return (
    <button type="button" className="usage-strip-item" title="Pizarra: dibuja tú o Claude, como en Excalidraw" onClick={() => void goToView("pizarra")}>
      <Whiteboard size={15} trigger="parent" />
      Pizarra
    </button>
  );
};
