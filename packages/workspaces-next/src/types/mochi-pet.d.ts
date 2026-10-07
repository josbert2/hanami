// mochi-pet.js (packages/workspaces/ui): the showcase's «Mochi mascota» as a widget, loaded in index.html.

interface MochiPetInstance {
  element: HTMLElement;
  refresh: () => Promise<void>;
  destroy: () => void;
}

interface MochiPetLibrary {
  mount: (host: HTMLElement, options?: { api?: string; size?: number; storageKey?: string }) => MochiPetInstance;
}

interface Window {
  MochiPet?: MochiPetLibrary;
}
