import { useEffect, useRef } from "react";
import { create } from "zustand";

export type AppCommand = "newSession" | "stashMenu" | "remoteMenu";

interface AppCommandsState {
  requests: Record<AppCommand, number>;
  request: (command: AppCommand) => void;
}

// Commands fired from outside the component that owns them (the palette, a shortcut, a notice): each request bumps a
// counter and the owner runs it once.
export const useAppCommandsStore = create<AppCommandsState>((set) => ({
  requests: { newSession: 0, stashMenu: 0, remoteMenu: 0 },
  request: (command) => set((current) => ({ requests: { ...current.requests, [command]: current.requests[command] + 1 } })),
}));

export const requestAppCommand = (command: AppCommand) => useAppCommandsStore.getState().request(command);

export const useAppCommand = (command: AppCommand, onCommand: () => void) => {
  const count = useAppCommandsStore((state) => state.requests[command]);
  const seenCount = useRef(count);
  const latestHandler = useRef(onCommand);
  useEffect(() => {
    latestHandler.current = onCommand;
  });
  useEffect(() => {
    if (count === seenCount.current) return;
    seenCount.current = count;
    latestHandler.current();
  }, [count]);
};
