import { useEffect } from "react";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { sidebarStateOf } from "@/components/shell/use-sidebar-toggle";
import { useSidePanelStore } from "@/components/side-panel/side-panel-store";
import { useVideoSplitStore } from "./video-split-store";

// Next to the sidebar toggle while the sidebar is collapsed (the narrow strip or hidden): splits the screen in two, the
// chat and a video.
export const VideoSplitButton = () => {
  const isSidebarCollapsed = useAppearanceStore((state) => ["hidden", "mini"].includes(sidebarStateOf(state.values)));
  const isOn = useVideoSplitStore((state) => state.isOn);
  const toggle = useVideoSplitStore((state) => state.toggle);
  // Closing the pane or switching it to another surface ends the split too.
  const isShowingVideo = useSidePanelStore((state) => state.isOpen && state.surface === "video");
  const isSplit = isOn && isShowingVideo;

  useEffect(() => {
    if (isOn && !isShowingVideo) useVideoSplitStore.setState({ isOn: false, before: null });
  }, [isOn, isShowingVideo]);
  useEffect(() => {
    document.documentElement.classList.toggle("is-video-split", isSplit);
  }, [isSplit]);

  if (!isSidebarCollapsed && !isSplit) return null;
  const label = isSplit ? "Cerrar el video" : "Dividir: chat y video";
  return (
    <button type="button" className="header-icon video-split-toggle" aria-pressed={isSplit} aria-label={label} data-tip={label} onClick={toggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M12 4v16" />
        <path d="m15.5 9.5 3 2.5-3 2.5z" />
      </svg>
    </button>
  );
};
