import { create } from "zustand";

// El proyecto abierto en la vista Proyectos (null: la lista). Aparte de la vista para que la barra lateral no la cargue.
export const useProyectosStore = create<{ openId: string | null; setOpenId: (openId: string | null) => void }>((set) => ({
  openId: null,
  setOpenId: (openId) => set({ openId }),
}));
