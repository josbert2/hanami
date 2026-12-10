import { useQuery } from "@tanstack/react-query";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { fondosQuery } from "@/api/queries";
import { appearanceNumber, appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { readWelcomeAscii } from "@/components/settings/welcome-bg/welcome-ascii-options";
import { startDitherClouds } from "./utils/dither-clouds";
import "@/styles/welcome-background.css";

// Fondo de la bienvenida de una sesión nueva (Mochi grande y el composer), como los fondos del login: tus imágenes de la
// galería (servidor lens-fondos, :4395, grupo «tuyos»). Cada sesión nueva arranca con una al azar; el botón de abajo a la
// derecha pasa a la siguiente. Sin imágenes tuyas, van las nubes tramadas (utils/dither-clouds.ts, como paradev.com).
// Con el ASCII de Ajustes → Inicio prendido, va ese en su lugar.
const WELCOME_GROUPS = new Set(["tuyos"]);

const DitherClouds = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => (canvasRef.current ? startDitherClouds(canvasRef.current) : undefined), []);
  return <canvas ref={canvasRef} className="welcome-clouds" aria-hidden="true" />;
};

const GradientASCII = lazy(() => import("@/vendor/gradient-ascii/GradientASCII"));

const WelcomeAscii = () => {
  const raw = useAppearanceStore((state) => state.values.welcomeAscii);
  const opacity = useAppearanceStore((state) => appearanceNumber(state.values, "welcomeAsciiOpacity"));
  return (
    <Suspense fallback={null}>
      <GradientASCII {...readWelcomeAscii(raw)} className="welcome-ascii" style={{ opacity: opacity / 100 }} />
    </Suspense>
  );
};

export const WelcomeBackground = () => {
  const isAscii = useAppearanceStore((state) => appearanceText(state.values, "welcomeAsciiOn") === "on");
  return isAscii ? <WelcomeAscii /> : <WelcomePhotos />;
};

const WelcomePhotos = () => {
  const gallery = useQuery(fondosQuery);
  const photos = (gallery.data?.fondos ?? []).flatMap((fondo) => (WELCOME_GROUPS.has(fondo.group) && fondo.image && !fondo.video ? [fondo.image] : []));
  const [pick, setPick] = useState(Math.random);
  if (!photos.length) return <DitherClouds />;
  const index = Math.floor(pick * photos.length) % photos.length;
  const setIndex = (next: number) => setPick((next + 0.5) / photos.length);
  return (
    <>
      <img className="welcome-photo" key={index} src={photos[index]} alt="" decoding="async" aria-hidden="true" />
      <button type="button" className="welcome-photo-next" onClick={() => setIndex((index + 1) % photos.length)} aria-label="Cambiar el fondo" data-tip={`Fondo ${index + 1} de ${photos.length}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7" />
        </svg>
      </button>
    </>
  );
};
