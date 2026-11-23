import { useEffect } from "react";
import { create } from "zustand";
import { CHAT_BACKDROP_URLS } from "./appearance-constants";
import { appearanceNumber, appearanceText, useAppearanceStore } from "./appearance-store";

const MINUTE_MS = 60_000;
const IMAGES = Object.values(CHAT_BACKDROP_URLS);

// Fondo «Aleatorio»: which image is up now; `next` picks another one, never the same twice in a row.
export const useChatBackdropRandom = create<{ url: string; next: () => void }>((set, get) => ({
  url: "",
  next: () => {
    const choices = IMAGES.filter((url) => url !== get().url);
    set({ url: choices[Math.floor(Math.random() * choices.length)] ?? "" });
  },
}));

// With the backdrop on «Aleatorio», puts a random image behind the chat and swaps it every chatBgEvery minutes.
// The inline --chat-bg-url on <html> beats the per-image rules of chat-backdrop.css.
export const useChatBackdropRotation = () => {
  const isRandom = useAppearanceStore((state) => appearanceText(state.values, "chatBg") === "random");
  const everyMinutes = useAppearanceStore((state) => appearanceNumber(state.values, "chatBgEvery"));
  const url = useChatBackdropRandom((state) => state.url);

  useEffect(() => {
    if (!isRandom) return;
    const { next } = useChatBackdropRandom.getState();
    if (!useChatBackdropRandom.getState().url) next();
    const timer = window.setInterval(next, Math.max(1, everyMinutes) * MINUTE_MS);
    return () => window.clearInterval(timer);
  }, [isRandom, everyMinutes]);

  useEffect(() => {
    const root = document.documentElement;
    if (isRandom && url) root.style.setProperty("--chat-bg-url", `url("${url}")`);
    else root.style.removeProperty("--chat-bg-url");
  }, [isRandom, url]);
};
