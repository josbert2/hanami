import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useShallow } from "zustand/react/shallow";
import { AFK_3D_TEMPLATE, AFK_CHECK_MS, AFK_FALLBACK_TEMPLATE, AFK_LINE_CHANCE_DIVISOR, AFK_SCREEN_PIXEL_RATIO, AFK_TICK_MS, AFK_WAKE_MOVE_PX, AFK_WALK_LINES } from "./afk-constants";
import { AfkScreen } from "./afk-screen";
import { afkAfterMs, idleForMs, useAfkStore } from "./afk-store";
import { useAfkActivity } from "./use-afk-activity";
import { useMochi3D } from "./use-mochi-3d";
import { isLiteMode } from "@/utils/lite-mode";

interface PointerStart {
  x: number;
  y: number;
}

// Modo ausente: after a while without keyboard or mouse (or Alt+A, or «Probar ahora»), the window goes to sleep with
// Mochi. Any key brings you back, and so do a click or a real mouse move — except in Mochi 3D, where the mouse plays.
export const AfkLayer = () => {
  const { settings, isActive, since, exit } = useAfkStore(useShallow((state) => ({ settings: state.settings, isActive: state.isActive, since: state.since, exit: state.exit })));
  const layerRef = useRef<HTMLDivElement>(null);
  const pointerStart = useRef<PointerStart | null>(null);
  const [now, setNow] = useState(Date.now);
  const [lineIndex, setLineIndex] = useState(0);
  const [didFail3d, setDidFail3d] = useState(false);
  const activity = useAfkActivity(since);
  const shownActivity = settings.showRuns ? activity : [];
  const template = didFail3d && settings.template === AFK_3D_TEMPLATE ? AFK_FALLBACK_TEMPLATE : settings.template;

  useEffect(() => {
    const timer = window.setInterval(() => {
      const { isActive: isAway, settings: current } = useAfkStore.getState();
      if (!isAway && current.enabled && !isLiteMode() && idleForMs() > afkAfterMs(current)) useAfkStore.getState().enter();
    }, AFK_CHECK_MS);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (useAfkStore.getState().isActive) {
        event.preventDefault();
        event.stopPropagation();
        return useAfkStore.getState().exit();
      }
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === "KeyA") {
        event.preventDefault();
        useAfkStore.getState().enter(true);
      }
    };
    document.addEventListener("keydown", onKeyDown, { capture: true });
    return () => document.removeEventListener("keydown", onKeyDown, { capture: true });
  }, []);

  useEffect(() => {
    if (!isActive) return;
    pointerStart.current = null;
    setDidFail3d(false);
    setNow(Date.now());
    setLineIndex(0);
    const timer = window.setInterval(() => {
      setNow(Date.now());
      if (Date.now() % AFK_LINE_CHANCE_DIVISOR === 0) setLineIndex((index) => (index + 1) % AFK_WALK_LINES.length);
    }, AFK_TICK_MS);
    return () => window.clearInterval(timer);
  }, [isActive]);

  useMochi3D(layerRef, {
    isEnabled: isActive && template === AFK_3D_TEMPLATE,
    isInteractive: true,
    maxPixelRatio: AFK_SCREEN_PIXEL_RATIO,
    options: { ...settings.three, mochiColor: settings.mochiColor },
    lines: [...AFK_WALK_LINES, ...activity.map((item) => item.text)],
    onFail: () => setDidFail3d(true),
  });

  return createPortal(
    <div
      className="afk"
      id="afk"
      ref={layerRef}
      hidden={!isActive}
      role="dialog"
      aria-label="Modo ausente"
      data-template={isActive ? template : undefined}
      data-palette={isActive ? settings.palette : undefined}
      onPointerDown={(event) => {
        if (template === AFK_3D_TEMPLATE && !(event.target instanceof Element && event.target.closest("[data-afk-exit]"))) return;
        event.preventDefault();
        exit();
      }}
      onPointerMove={(event) => {
        if (template === AFK_3D_TEMPLATE) return;
        if (!pointerStart.current) pointerStart.current = { x: event.clientX, y: event.clientY };
        else if (Math.hypot(event.clientX - pointerStart.current.x, event.clientY - pointerStart.current.y) > AFK_WAKE_MOVE_PX) exit();
      }}
    >
      {isActive ? <AfkScreen settings={{ ...settings, template }} since={since} now={now} activity={shownActivity} walkLine={AFK_WALK_LINES[lineIndex]} isWalkLineNew={lineIndex > 0} /> : null}
    </div>,
    document.body,
  );
};
