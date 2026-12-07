import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Workspace } from "@/api/types";
import { HanamiMark } from "@/components/shell/hanami-mark";
import "@/styles/hero-empty.css";

// Pétalo chico que cae detrás del saludo: base en el origen, punta hacia arriba, con la muesca del cerezo.
const FALLING_PETAL = "M0 0C-11.25 -3.96 -12.15 -17.6 -4.95 -22Q-1.8 -21.34 0 -18.92Q1.8 -21.34 4.95 -22C12.15 -17.6 11.25 -3.96 0 0Z";
const FALLING = Array.from({ length: 9 }, (_, index) => ({
  leftPercent: ((index * 37) % 100) + 2,
  delayS: (index * 1.7) % 9,
  durationS: 9 + ((index * 3) % 6),
  sizePx: 8 + ((index * 5) % 7),
  isLight: index % 3 === 0,
}));

// A fresh session gets the welcome: the Hanami mark, a question, the composer in the middle. Petals drift down behind it
// (hanami is looking at the cherry blossoms); hovering turns the flower one petal, a click blooms it again with a gust.
export const HeroEmpty = ({ workspace }: { workspace: Workspace }) => {
  const [bloomCount, setBloomCount] = useState(0);
  const [introCount, setIntroCount] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  // The hero can mount while the thread is still hidden (session loading, another tab), so the entrance would play
  // unseen: replay it every time the hero actually comes into view, and when switching workspace.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let wasVisible = false;
    const observer = new IntersectionObserver(([entry]) => {
      const isVisible = Boolean(entry?.isIntersecting);
      if (isVisible && !wasVisible) setIntroCount((count) => count + 1);
      wasVisible = isVisible;
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [workspace.id]);

  return (
    <div className="hero-empty hero-hanami" ref={rootRef}>
      <div className="hero-petals" aria-hidden="true">
        {FALLING.map((petal, index) => (
          <svg
            key={`${bloomCount}-${index}`}
            className="hero-petal"
            width={petal.sizePx}
            height={petal.sizePx}
            viewBox="-12 -24 24 26"
            style={
              {
                left: `${petal.leftPercent}%`,
                animationDelay: `${bloomCount ? index * 0.08 : petal.delayS}s`,
                animationDuration: `${bloomCount ? 3.2 + index * 0.2 : petal.durationS}s`,
              } as CSSProperties
            }
          >
            <path d={FALLING_PETAL} fill={petal.isLight ? "#F7A3BD" : "#F0648F"} />
          </svg>
        ))}
      </div>
      <button type="button" className="hero-flower" onClick={() => setBloomCount((count) => count + 1)} aria-label="Hanami">
        <HanamiMark key={`${workspace.id}-${introCount}-${bloomCount}`} sizePx={132} strokeScale={0.5} />
      </button>
      <h2>
        ¿Qué hacemos en <em>{workspace.name}</em>?
      </h2>
      <p>Pídele algo, adjunta una captura o escribe / para tus comandos.</p>
    </div>
  );
};
