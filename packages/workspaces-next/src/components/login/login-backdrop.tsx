import { useQuery } from "@tanstack/react-query";
import { type RefObject, useState } from "react";
import { fondosQuery } from "@/api/queries";
import { LoginTemple } from "./login-temple";

// Fondos del login: el templo de siempre y los de la galería: los de aside.com (public/login/aside-*),
// los halftone de la bienvenida y los tuyos (servidor lens-fondos, :4395). El botón de abajo a la derecha pasa al siguiente y la elección queda
// guardada en este equipo. Mientras la galería carga (o si el servidor no responde) quedan los de aside.com.
const STORAGE_KEY = "login-backdrop";
const LOGIN_GROUPS = ["login", "halftone", "tuyos"];
interface Backdrop {
  id: string;
  label: string;
  image?: string;
  video?: string;
}
const TEMPLE: Backdrop = { id: "templo", label: "Templo" };
const FALLBACK: Backdrop[] = [
  TEMPLE,
  { id: "login/aside-hero", label: "Nubes animadas", video: "/login/aside-hero.mp4", image: "/login/aside-hero.jpg" },
  { id: "login/aside-cielo", label: "Cielo", image: "/login/aside-cielo.jpg" },
  { id: "login/aside-banner", label: "Banner", image: "/login/aside-banner.jpg" },
];
// Before the gallery, the saved ids were "hero", "cielo" and "banner".
const OLD_IDS: Record<string, string> = { hero: "login/aside-hero", cielo: "login/aside-cielo", banner: "login/aside-banner" };

export const LoginBackdrop = ({ quietRef }: { quietRef: RefObject<HTMLElement | null> }) => {
  const gallery = useQuery(fondosQuery);
  const fromGallery = (gallery.data?.fondos ?? []).filter((fondo) => LOGIN_GROUPS.includes(fondo.group)).toSorted((a, b) => LOGIN_GROUPS.indexOf(a.group) - LOGIN_GROUPS.indexOf(b.group));
  const backdrops = fromGallery.length ? [TEMPLE, ...fromGallery] : FALLBACK;
  const [savedId, setSavedId] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY) ?? "templo";
    return OLD_IDS[saved] ?? saved;
  });
  const index = Math.max(0, backdrops.findIndex((backdrop) => backdrop.id === savedId));
  const backdrop = backdrops[index] ?? TEMPLE;
  const next = backdrops[(index + 1) % backdrops.length] ?? TEMPLE;
  const rotate = () => {
    setSavedId(next.id);
    localStorage.setItem(STORAGE_KEY, next.id);
  };
  return (
    <>
      {backdrop.id === TEMPLE.id ? (
        <LoginTemple quietRef={quietRef} />
      ) : (
        <div className="login-backdrop" key={backdrop.id} aria-hidden="true">
          {backdrop.video ? <video src={backdrop.video} poster={backdrop.image} autoPlay muted loop playsInline /> : <img src={backdrop.image} alt="" />}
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
