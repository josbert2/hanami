import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect, useState } from "react";
import { api } from "@/api";
import { SegmentedControl } from "@/components/segmented-control";
import { CAPTURE_PROTOCOL_ORIGIN } from "@/constants";
import { useTauriEvent } from "@/hooks/use-tauri-event";
import type { ScrollProgress } from "@/types";

export const ScrollPreview = () => {
  const [progress, setProgress] = useState<ScrollProgress | null>(null);
  const [isAuto, setIsAuto] = useState(true);

  useEffect(() => {
    void api.getSettings().then((settings) => setIsAuto(settings.scrollAuto));
    void getCurrentWindow().show();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") void api.cancelScrollCapture();
      if (event.key === "Enter") void api.finishScrollCapture();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useTauriEvent<ScrollProgress>("scroll-progress", setProgress);

  const changeMode = (mode: "auto" | "manual") => {
    const isNowAuto = mode === "auto";
    setIsAuto(isNowAuto);
    void api.setScrollAuto(isNowAuto);
    void api.getSettings().then((settings) => api.setSettings({ ...settings, scrollAuto: isNowAuto }));
  };

  return (
    <div className="hud flex h-full flex-col overflow-hidden rounded-xxlarge">
      <header className="flex flex-col gap-2 p-3">
        <div className="flex items-center justify-between">
          <span className="text-headline font-medium">Captura con scroll</span>
          <span className="text-callout text-zinc-400 tabular-nums">{progress ? `${progress.height} px` : ""}</span>
        </div>
        <SegmentedControl
          isOnDarkSurface
          options={[
            { id: "auto", label: "Automático" },
            { id: "manual", label: "A mano" },
          ]}
          value={isAuto ? "auto" : "manual"}
          onChange={changeMode}
        />
        <p className="text-callout text-zinc-400">{isAuto ? "La página baja sola y termina al llegar al final." : "Desplázate despacio; ve armándose aquí."}</p>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto bg-zinc-950/60 px-3">
        {progress && <img src={`${CAPTURE_PROTOCOL_ORIGIN}/scroll-preview/current?h=${progress.height}`} alt="" className="w-full rounded-medium" />}
      </div>
      <footer className="flex gap-2 p-3">
        <button type="button" onClick={() => void api.cancelScrollCapture()} className="h-9 flex-1 rounded-xlarge bg-white/10 text-body hover:bg-white/15">
          Cancelar
        </button>
        <button type="button" onClick={() => void api.finishScrollCapture()} className="h-9 flex-1 rounded-xlarge bg-primary text-body font-semibold text-white hover:bg-primary-hover">
          Listo
        </button>
      </footer>
    </div>
  );
};
