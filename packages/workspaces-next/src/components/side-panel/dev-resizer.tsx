import { type PointerEvent as ReactPointerEvent, useEffect } from "react";
import { readStoredText } from "@/utils/read-stored-text";
import { DEV_WIDTH_MAX_PX, DEV_WIDTH_MIN_PX, DEV_WIDTH_STORAGE_KEY } from "./side-panel-constants";
import { writeStored } from "./utils/write-stored";

const applyDevWidth = (width: number) => {
  const clamped = Math.round(Math.min(DEV_WIDTH_MAX_PX, Math.max(DEV_WIDTH_MIN_PX, width)));
  document.documentElement.style.setProperty("--dev-width", `${clamped}px`);
  return clamped;
};

// The pane keeps a width you can drag (remembered); a double click goes back to the default.
export const DevResizer = ({ isHidden }: { isHidden: boolean }) => {
  useEffect(() => {
    const savedWidth = Number(readStoredText(DEV_WIDTH_STORAGE_KEY));
    if (savedWidth) applyDevWidth(savedWidth);
  }, []);

  const startResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const main = document.getElementById("main")?.getBoundingClientRect();
    if (!main) return;
    let width = 0;
    document.body.classList.add("is-resizing-dev");
    const move = (moveEvent: PointerEvent) => {
      width = applyDevWidth(main.right - moveEvent.clientX);
    };
    const release = () => {
      document.body.classList.remove("is-resizing-dev");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", release);
      if (width) writeStored(DEV_WIDTH_STORAGE_KEY, String(width));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", release);
  };

  const resetWidth = () => {
    document.documentElement.style.removeProperty("--dev-width");
    try {
      localStorage.removeItem(DEV_WIDTH_STORAGE_KEY);
    } catch {}
  };

  return (
    <div
      className="dev-resizer"
      id="dev-resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label="Ancho del panel"
      title="Arrastra para cambiar el ancho"
      hidden={isHidden}
      onPointerDown={startResize}
      onDoubleClick={resetWidth}
    />
  );
};
