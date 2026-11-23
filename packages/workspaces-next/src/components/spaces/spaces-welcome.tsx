import { readStoredText } from "@/utils/read-stored-text";
import { savePref } from "@/utils/save-pref";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { create } from "zustand";
import { workspacesQuery } from "@/api/queries";
import { useGoToView } from "@/hooks/use-go-to-view";
import { botsQuery } from "@/components/bots/bots-query";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import "@/styles/spaces-welcome.css";

// Bienvenida «Spaces» (como la de ChatGPT Space): un cielo de estrellas, tus workspaces más recientes flotando como
// tarjetas con quién anda en cada una (tú, Claude, tus bots) y «Continuar al espacio». Sale una vez al abrir la app
// con Ajustes → General → Fondo → «Bienvenida Spaces», o a pedido con «Ver ahora».

// Se ve sola una sola vez en este navegador: al cerrarla queda guardado. Después sale solo a pedido («Ver ahora» o el
// título de Espacio).
const SEEN_KEY = "lens-spaces-welcome-seen";
export const hasSeenSpacesWelcome = () => readStoredText(SEEN_KEY) === "1";

export const useSpacesWelcome = create<{ isOpen: boolean; open: () => void; close: () => void }>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => {
    savePref(SEEN_KEY, "1");
    set({ isOpen: false });
  },
}));

// Una vez por carga de la página, aunque el ajuste se prenda y apague.
let hasShownThisLoad = false;

const STAR_COUNT = 900;
const TWINKLE_MS = 2600;
const STAR_TINTS = ["255,255,255", "255,214,170", "170,200,255", "255,190,150"];
const ClaudeMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9 4.9 19.1" />
  </svg>
);

const Starfield = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stars = Array.from({ length: STAR_COUNT }, () => ({
      x: Math.random(),
      y: Math.random(),
      size: Math.random() ** 3 * 1.8 + 0.3,
      tint: STAR_TINTS[Math.floor(Math.random() * STAR_TINTS.length)],
      phase: Math.random() * Math.PI * 2,
    }));
    let frame = 0;
    const draw = (time: number) => {
      const ratio = devicePixelRatio || 1;
      const { clientWidth: width, clientHeight: height } = canvas;
      if (canvas.width !== width * ratio) {
        canvas.width = width * ratio;
        canvas.height = height * ratio;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      for (const star of stars) {
        const twinkle = isStill ? 0.8 : 0.55 + 0.45 * Math.sin(star.phase + (time / TWINKLE_MS) * Math.PI * 2);
        context.fillStyle = `rgba(${star.tint},${(0.35 + star.size / 3) * twinkle})`;
        context.beginPath();
        context.arc(star.x * width, star.y * height, star.size, 0, Math.PI * 2);
        context.fill();
        if (star.size > 1.6) {
          context.fillStyle = `rgba(${star.tint},${0.08 * twinkle})`;
          context.beginPath();
          context.arc(star.x * width, star.y * height, star.size * 4, 0, Math.PI * 2);
          context.fill();
        }
      }
      if (!isStill) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={canvasRef} className="spaces-stars" aria-hidden="true" />;
};

export const SpacesWelcome = () => {
  const isOn = useAppearanceStore((state) => appearanceText(state.values, "spacesWelcome") === "on");
  const { isOpen, open, close } = useSpacesWelcome();
  const workspaces = useQuery(workspacesQuery);
  const bots = useQuery(botsQuery);
  const continueRef = useRef<HTMLButtonElement>(null);
  const goToView = useGoToView();
  const enterSpace = () => {
    close();
    void goToView("espacio");
  };

  useEffect(() => {
    if (!isOn || hasShownThisLoad || hasSeenSpacesWelcome()) return;
    hasShownThisLoad = true;
    open();
  }, [isOn, open]);

  useEffect(() => {
    if (!isOpen) return;
    continueRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [isOpen, close]);

  if (!isOpen) return null;

  // Las cuatro tarjetas de la referencia (póster, página, sitio y plano) con tus workspaces más recientes y, en cada
  // una, quién anda ahí: tus bots y Claude.
  const recent = [...(workspaces.data ?? [])].sort((a, b) => (b.lastActivity ?? 0) - (a.lastActivity ?? 0));
  const names = recent.map((workspace) => workspace.name);
  const people = (bots.data?.bots ?? []).filter((bot) => bot.active !== false).map((bot) => bot.name);
  const name = (index: number, fallback: string) => names[index] ?? fallback;
  const person = (index: number, fallback: string) => people[index] ?? fallback;

  return (
    <div className="spaces-welcome" role="dialog" aria-modal="true" aria-labelledby="spaces-welcome-title">
      <Starfield />
      <div className="spaces-card is-poster" style={{ left: "30.5%", top: "28%", "--tilt": "-3deg", "--drift": "9s", "--delay": "0ms" }} aria-hidden="true">
        <i className="spaces-chip">{new Date().getFullYear()}</i>
        <b>{name(0, "Notas del estudio")}</b>
        <small>Una nueva perspectiva</small>
        <span className="spaces-tag" style={{ "--tag": "#0ea5e9", left: "-30px", top: "18px" }}>{person(0, "Maya")}</span>
        <span className="spaces-tag is-claude" style={{ right: "-46px", bottom: "-22px" }}>
          <ClaudeMark />
          Claude
        </span>
      </div>
      <div className="spaces-card is-page" style={{ left: "72%", top: "30%", "--tilt": "5deg", "--drift": "11s", "--delay": "90ms" }} aria-hidden="true">
        <b>{name(1, "La era de la inteligencia")}</b>
        <small>{new Date().toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" })}</small>
        <span className="spaces-page-img" style={{ backgroundImage: 'url("/spaces/cerezos-lago.jpg")' }} />
        <span className="spaces-lines"><i /><i /><i /><i /><i /><i /><i /></span>
        <span className="spaces-tag" style={{ "--tag": "#a855f7", right: "-62px", top: "112px" }}>{person(1, "Henry")}</span>
      </div>
      <div className="spaces-card is-site" style={{ left: "33.5%", top: "65.5%", "--tilt": "4deg", "--drift": "10s", "--delay": "180ms" }} aria-hidden="true">
        <span className="spaces-dots"><i /><i /><i /></span>
        <span className="spaces-site">
          <small>{name(2, "Estudio Kiln").toUpperCase()}</small>
          <span className="spaces-site-hero" style={{ backgroundImage: 'url("/spaces/lakeside-morning.jpg")' }} />
          <span className="spaces-site-row">
            <i style={{ backgroundImage: 'url("/spaces/sakura-field.jpg")' }} />
            <i style={{ backgroundImage: 'url("/spaces/cerezos-lago.jpg")' }} />
            <i style={{ backgroundImage: 'url("/spaces/lakeside-morning.jpg")' }} />
          </span>
        </span>
        <span className="spaces-tag" style={{ "--tag": "#14b8a6", right: "8px", bottom: "-14px" }}>{person(2, "Eric")}</span>
      </div>
      <div className="spaces-card is-blueprint" style={{ left: "71.5%", top: "63.5%", "--tilt": "14deg", "--drift": "12s", "--delay": "270ms" }} aria-hidden="true">
        <svg viewBox="0 0 120 150" className="spaces-lamp">
          <path d="M30 132h44M52 132l-6-46 34-38M80 48l18 10M74 38l30 18-6 12-30-18Z" />
          <circle cx="46" cy="86" r="3" />
          <circle cx="80" cy="48" r="3" />
          <path d="M10 20v110M14 132h4M10 14h4" strokeDasharray="2 3" />
        </svg>
        <small>{name(3, "Lámpara de escritorio").toUpperCase()}</small>
        <span className="spaces-tag" style={{ "--tag": "#facc15", "--tag-ink": "#1a1a1a", right: "-40px", top: "34px" }}>{person(3, "Jasmine")}</span>
      </div>
      <span className="spaces-tag is-you" aria-hidden="true">
        Tú
      </span>
      <div className="spaces-hero">
        <h1 id="spaces-welcome-title">Te damos la bienvenida a Workspaces Space</h1>
        <p>
          Tu nuevo espacio para crear, compartir
          <br />y colaborar con tus bots y Claude
        </p>
        <button ref={continueRef} type="button" onClick={enterSpace}>
          Continuar al espacio
        </button>
      </div>
    </div>
  );
};
