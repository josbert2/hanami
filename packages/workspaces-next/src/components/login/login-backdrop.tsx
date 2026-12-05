import { type RefObject, useState } from "react";
import { LoginTemple } from "./login-temple";

// Fondos del login: el templo de siempre y los de aside.com (public/login/aside-*). El botón de abajo a la derecha pasa
// al siguiente y la elección queda guardada en este equipo.
const STORAGE_KEY = "login-backdrop";
const BACKDROPS = [
  { id: "templo", label: "Templo" },
  { id: "hero", label: "Nubes animadas", video: "/login/aside-hero.mp4", image: "/login/aside-hero.jpg" },
  { id: "cielo", label: "Cielo", image: "/login/aside-cielo.jpg" },
  { id: "banner", label: "Banner", image: "/login/aside-banner.jpg" },
] as const;

const readSaved = () => {
  const saved = localStorage.getItem(STORAGE_KEY);
  return Math.max(0, BACKDROPS.findIndex((backdrop) => backdrop.id === saved));
};

export const LoginBackdrop = ({ quietRef }: { quietRef: RefObject<HTMLElement | null> }) => {
  const [index, setIndex] = useState(readSaved);
  const backdrop = BACKDROPS[index] ?? BACKDROPS[0];
  const next = BACKDROPS[(index + 1) % BACKDROPS.length] ?? BACKDROPS[0];
  const rotate = () => {
    const nextIndex = (index + 1) % BACKDROPS.length;
    setIndex(nextIndex);
    localStorage.setItem(STORAGE_KEY, BACKDROPS[nextIndex]?.id ?? "templo");
  };
  return (
    <>
      {backdrop.id === "templo" ? (
        <LoginTemple quietRef={quietRef} />
      ) : (
        <div className="login-backdrop" key={backdrop.id} aria-hidden="true">
          {"video" in backdrop ? <video src={backdrop.video} poster={backdrop.image} autoPlay muted loop playsInline /> : <img src={backdrop.image} alt="" />}
        </div>
      )}
      <button type="button" className="login-backdrop-next" onClick={rotate} aria-label={`Cambiar fondo (siguiente: ${next.label})`} data-tip={`Fondo: ${backdrop.label}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7" />
        </svg>
        <span>{backdrop.label}</span>
      </button>
    </>
  );
};
