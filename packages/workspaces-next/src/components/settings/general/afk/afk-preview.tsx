import { useEffect, useRef, useState } from "react";
import { AFK_3D_TEMPLATE, AFK_FALLBACK_TEMPLATE, AFK_FINISHED_COLOR, AFK_PREVIEW_AWAY_MINUTES, AFK_PREVIEW_FALLBACK_SCALE, AFK_PREVIEW_FINISHED_MINUTES_AGO, AFK_PREVIEW_PIXEL_RATIO, AFK_PREVIEW_WIDTH_PX, AFK_WORKING_COLOR, MINUTE_MS } from "./afk-constants";
import { AfkScreen } from "./afk-screen";
import type { AfkSettings } from "./afk-store";
import { useMochi3D } from "./use-mochi-3d";
import { afkClock } from "./utils/afk-clock";

interface AfkPreviewProps {
  settings: AfkSettings;
  didFail3d: boolean;
  onFail3d: () => void;
}

// The preview is the real screen at 960×600, scaled down to fit its frame. Its 3D scene only exists while Ajustes
// shows it: a WebGL context per hidden preview would be waste.
export const AfkPreview = ({ settings, didFail3d, onFail3d }: AfkPreviewProps) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [isSeen, setIsSeen] = useState(false);
  const template = didFail3d && settings.template === AFK_3D_TEMPLATE ? AFK_FALLBACK_TEMPLATE : settings.template;
  const now = Date.now();
  const activity = settings.showRuns
    ? [
        { color: AFK_WORKING_COLOR, text: "relay · trabajando" },
        { color: AFK_FINISHED_COLOR, text: "ERP · terminó", at: afkClock(now - AFK_PREVIEW_FINISHED_MINUTES_AGO * MINUTE_MS) },
      ]
    : [];

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(() => frame.style.setProperty("--afk-scale", String(frame.clientWidth / AFK_PREVIEW_WIDTH_PX || AFK_PREVIEW_FALLBACK_SCALE)));
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new IntersectionObserver(([entry]) => setIsSeen(Boolean(entry?.isIntersecting)));
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useMochi3D(stageRef, {
    isEnabled: isSeen && template === AFK_3D_TEMPLATE,
    isInteractive: false,
    maxPixelRatio: AFK_PREVIEW_PIXEL_RATIO,
    options: { ...settings.three, mochiColor: settings.mochiColor },
    onFail: onFail3d,
  });

  return (
    <div className="afk-preview-frame" ref={frameRef}>
      <div className="afk is-preview" id="afk-preview" aria-hidden="true" ref={stageRef} data-template={template} data-palette={settings.palette}>
        <AfkScreen settings={{ ...settings, template }} since={now - AFK_PREVIEW_AWAY_MINUTES * MINUTE_MS} now={now} activity={activity} />
      </div>
    </div>
  );
};
