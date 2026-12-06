import { useState } from "react";
import "@/styles/welcome-background.css";

// Fondo de la bienvenida de una sesión nueva (Mochi grande y el composer), como los fondos del login: la lista vive acá
// y cada sesión nueva arranca con una al azar; el botón de abajo a la derecha pasa a la siguiente. Son los 9 fondos
// halftone que Adrien Ninet compartió para usar (x.com/adrien_ninet/status/2129193778519167176), en public/welcome-photos.
const PHOTOS = Array.from({ length: 9 }, (_, index) => `/welcome-photos/halftone-${index + 1}.webp`);

export const WelcomeBackground = () => {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * PHOTOS.length));
  return (
    <>
      <img className="welcome-photo" key={index} src={PHOTOS[index]} alt="" decoding="async" aria-hidden="true" />
      <button type="button" className="welcome-photo-next" onClick={() => setIndex((index + 1) % PHOTOS.length)} aria-label="Cambiar el fondo" data-tip={`Fondo ${index + 1} de ${PHOTOS.length}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7" />
        </svg>
      </button>
    </>
  );
};
