import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import type { CharacterFacing } from "./team-characters";
import { onOfficeHydrated, persistOffice } from "./office-sync";

// Other people in this office: every window reports where it walks (/api/office-presence) and draws the others.
const PRESENCE_MS = 700;
const CLIENT_KEY = "lens-office-client";
const NAME_KEY = "lens-office-my-name";

export interface OfficeVisitor {
  clientId: string;
  name: string;
  x: number;
  y: number;
  facing: CharacterFacing;
  character: string | null;
  isMoving: boolean;
}

const clientId = (() => {
  // Per tab, so two windows of the same browser are two people.
  try {
    const existing = sessionStorage.getItem(CLIENT_KEY);
    if (existing) return existing;
    const created = crypto.randomUUID();
    sessionStorage.setItem(CLIENT_KEY, created);
    return created;
  } catch {
    return crypto.randomUUID();
  }
})();

const readName = () => {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
};

interface NameState {
  name: string;
  setName: (name: string) => void;
}

// How others see you (your own tag always says «Tú»).
export const useMyNameStore = create<NameState>((set) => ({
  name: readName(),
  setName: (name) => {
    persistOffice(NAME_KEY, name.trim() ? name.slice(0, 40) : null);
    set({ name });
  },
}));

onOfficeHydrated(() => useMyNameStore.setState({ name: readName() }));

export const useOfficePresence = (workspaceId: string, layoutId: string, me: { x: number; y: number; facing: CharacterFacing; isMoving: boolean }, character: string | null) => {
  const [visitors, setVisitors] = useState<OfficeVisitor[]>([]);
  const meRef = useRef({ me, character });
  meRef.current = { me, character };

  useEffect(() => {
    let isActive = true;
    const report = async () => {
      const { me: position, character: look } = meRef.current;
      const response = await fetch("/api/office-presence", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workspaceId, layoutId, clientId, name: useMyNameStore.getState().name, x: position.x, y: position.y, facing: position.facing, character: look, isMoving: position.isMoving }),
      }).catch(() => null);
      if (!isActive || !response?.ok) return;
      const others: unknown = await response.json().catch(() => []);
      if (isActive && Array.isArray(others)) setVisitors(others);
    };
    void report();
    const timer = window.setInterval(() => void report(), PRESENCE_MS);
    return () => {
      isActive = false;
      window.clearInterval(timer);
    };
  }, [workspaceId, layoutId]);

  return visitors;
};
