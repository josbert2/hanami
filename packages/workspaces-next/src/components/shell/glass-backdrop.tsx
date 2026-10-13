import { useEffect, useRef } from "react";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { afkWallpaperUrl } from "@/components/settings/general/afk/utils/afk-wallpaper-url";
import "@/styles/glass-mode.css";

// Modo vidrio: the desktop wallpaper or a live wallpaper, blurred, behind the whole app. The video is drawn small and
// scaled up (the blur hides it) so it stays cheap, and it pauses while the window isn't visible.
export const GlassBackdrop = () => {
  const mode = useAppearanceStore((state) => appearanceText(state.values, "glassMode") || "off");
  const video = useAppearanceStore((state) => appearanceText(state.values, "glassVideo"));
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (mode !== "video") return;
    const sync = () => {
      const element = videoRef.current;
      if (!element) return;
      if (document.hidden) element.pause();
      else void element.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [mode]);

  if (mode === "desktop") return <div className="glass-backdrop" aria-hidden="true" style={{ backgroundImage: 'url("/api/vidrio/escritorio")' }} />;
  if (mode === "video" && video)
    return (
      <div className="glass-backdrop is-video" aria-hidden="true">
        <video ref={videoRef} src={afkWallpaperUrl(video)} autoPlay muted loop playsInline />
      </div>
    );
  return null;
};
