import { create } from "zustand";
import type { ShownNotice } from "./notify-types";

interface NotifyState {
  toasts: ShownNotice[];
  composerNotices: ShownNotice[];
  keyedIds: string[];
  composerSinks: number;
  hasToastStack: boolean;
}

export const useNotifyStore = create<NotifyState>(() => ({
  toasts: [],
  composerNotices: [],
  keyedIds: [],
  composerSinks: 0,
  hasToastStack: false,
}));
