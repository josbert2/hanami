import { create } from "zustand";
import { NALA_HIDDEN_KEY } from "@/constants";

// Si Nala se ve en la esquina: lo cambian su menú («Esconderla»), la patita y el interruptor del pie de la barra.
const readHidden = () => {
  try {
    return localStorage.getItem(NALA_HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
};

interface NalaStore {
  isHidden: boolean;
  setHidden: (hidden: boolean) => void;
}

export const useNalaStore = create<NalaStore>((set) => ({
  isHidden: readHidden(),
  setHidden: (hidden) => {
    set({ isHidden: hidden });
    try {
      localStorage.setItem(NALA_HIDDEN_KEY, hidden ? "1" : "0");
    } catch {}
  },
}));
