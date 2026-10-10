import { create } from "zustand";
import { useSidePanelStore } from "@/components/side-panel/side-panel-store";
import type { Surface } from "@/components/side-panel/side-panel-types";

interface VideoSplitState {
  isOn: boolean;
  before: { isOpen: boolean; surface: Surface } | null;
  toggle: () => void;
}

// Chat on the left, the Video surface (YouTube, Vimeo or a .mp4) on the right at half the width. Turning it off puts
// the side pane back the way it was.
export const useVideoSplitStore = create<VideoSplitState>((set, get) => ({
  isOn: false,
  before: null,
  toggle: () => {
    const panel = useSidePanelStore.getState();
    const { isOn, before } = get();
    if (isOn) {
      set({ isOn: false, before: null });
      if (before?.isOpen) panel.setSurface(before.surface);
      else panel.setOpen(false);
      return;
    }
    set({ isOn: true, before: { isOpen: panel.isOpen, surface: panel.surface } });
    panel.setOpen(true);
    panel.setSurface("video");
  },
}));
