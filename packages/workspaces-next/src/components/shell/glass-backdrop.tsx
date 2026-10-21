import { useEffect, useRef } from "react";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { afkWallpaperUrl } from "@/components/settings/general/afk/utils/afk-wallpaper-url";
import "@/styles/glass-mode.css";

// Modo vidrio: the desktop wallpaper or a live wallpaper, blurred, behind the whole app. The video is drawn small and
// scaled up (the blur hides it) so it stays cheap. It pauses on its current frame while the window isn't visible or
// has no focus, and for good in Modo lite: a moving picture under the blurred panes repaints them on every frame.
export const GlassBackdrop = () => {
  const mode = useAppearanceStore((state) => appearanceText(state.values, "glassMode") || "off");
  const video = useAppearanceStore((state) => appearanceText(state.values, "glassVideo"));
  const isLite = useAppearanceStore((state) => state.values.lite === "on");
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (mode !== "video") return;
    const sync = () => {
      const element = videoRef.current;
      if (!element) return;
      if (isLite || document.hidden || !document.hasFocus()) element.pause();
      else void element.play().catch(() => {});
    };
    // Blur also fires when the focus moves into one of our iframes: ask again once it settled.
    const syncAfterBlur = () => window.setTimeout(sync, 0);
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("blur", syncAfterBlur);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("blur", syncAfterBlur);
    };
  }, [mode, isLite, video]);

  if (mode === "desktop") return <div className="glass-backdrop" aria-hidden="true" style={{ backgroundImage: 'url("/api/vidrio/escritorio")' }} />;
  if (mode === "video" && video)
    return (
      <div className="glass-backdrop is-video" aria-hidden="true">
        <video ref={videoRef} src={afkWallpaperUrl(video)} autoPlay={!isLite} muted loop playsInline />
      </div>
    );
  return null;
};
