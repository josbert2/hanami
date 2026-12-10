import { useEffect, useState } from "react";
import { readImported } from "@/components/views/backgrounds/utils/read-saved-backgrounds";

// Legacy Mochi scripts that only some screens use (the pet, the Fondos shaders): they load the first time one asks,
// instead of with the app like the engine, the outfits and the extras (index.html).
const loading = new Map<string, Promise<void>>();
const loadScript = (src: string) => {
  const pending =
    loading.get(src) ??
    new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = () => resolve();
      script.onerror = () => {
        loading.delete(src);
        reject(new Error(`No pude cargar ${src}`));
      };
      document.head.append(script);
    });
  loading.set(src, pending);
  return pending;
};

export const loadMochiPet = () => (window.MochiPet ? Promise.resolve() : loadScript("/mochi-pet.js"));

// Imported backgrounds register on read; read them again once the library is here, so they mount like the built-in ones.
export const loadMochiPremium = () =>
  window.MochiPremium
    ? Promise.resolve()
    : loadScript("/vendor/mochi-premium.js").then(() => {
        readImported();
      });

export const useMochiPremium = () => {
  const [library, setLibrary] = useState(() => window.MochiPremium ?? null);
  useEffect(() => {
    if (library) return;
    let isCurrent = true;
    loadMochiPremium()
      .then(() => isCurrent && setLibrary(window.MochiPremium ?? null))
      .catch(() => {});
    return () => {
      isCurrent = false;
    };
  }, [library]);
  return library;
};
