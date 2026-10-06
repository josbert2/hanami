import { type Mochi3DOptions, type Mochi3DScene, mountMochi3D } from "@legacy-ui/afk-3d.js";
import { type RefObject, useEffect, useRef } from "react";

interface Mochi3DMountOptions {
  isEnabled: boolean;
  isInteractive: boolean;
  maxPixelRatio: number;
  options: Mochi3DOptions;
  lines?: string[];
  onFail: () => void;
}

// Mochi 3D on the host's [data-afk-3d] canvas (each mount is its own WebGL context). A scene that's already running
// only takes new options — rebuilding it would flash.
export const useMochi3D = (hostRef: RefObject<HTMLElement | null>, { isEnabled, isInteractive, maxPixelRatio, options, lines = [], onFail }: Mochi3DMountOptions) => {
  const sceneRef = useRef<Mochi3DScene | null>(null);
  const latest = useRef({ options, lines, onFail });
  latest.current = { options, lines, onFail };

  useEffect(() => {
    const host = hostRef.current;
    const canvas = host?.querySelector<HTMLCanvasElement>("[data-afk-3d]");
    if (!isEnabled || !host || !canvas) return;
    let isCurrent = true;
    mountMochi3D(host, {
      canvas,
      zzz: host.querySelector<HTMLElement>("[data-afk-3d-zzz]"),
      bubble: host.querySelector<HTMLElement>("[data-afk-3d-bubble]"),
      options: latest.current.options,
      lines: latest.current.lines,
      interactive: isInteractive,
      maxPixelRatio,
    })
      .then((scene) => {
        if (isCurrent) sceneRef.current = scene;
        else scene.destroy();
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        console.warn("Mochi 3D no pudo arrancar", error);
        latest.current.onFail();
      });
    return () => {
      isCurrent = false;
      sceneRef.current?.destroy();
      sceneRef.current = null;
    };
  }, [hostRef, isEnabled, isInteractive, maxPixelRatio]);

  const optionsKey = JSON.stringify(options);
  useEffect(() => {
    sceneRef.current?.update(latest.current.options);
  }, [optionsKey]);
};
