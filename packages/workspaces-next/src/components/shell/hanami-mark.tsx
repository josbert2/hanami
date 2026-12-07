import type { CSSProperties } from "react";

// Marca de Hanami (la misma de la landing): aro con marcas de registro y la flor de cerezo. Entra dibujando el aro y
// abriendo los pétalos uno a uno; al pasar el mouse por .nav-brand la flor gira un pétalo (styles/sidebar-nav.css).
const PETAL = "M0 0C-39 -14.4 -42.12 -64 -17.16 -80Q-6.24 -77.6 0 -68.8Q6.24 -77.6 17.16 -80C42.12 -64 39 -14.4 0 0Z";
const PETAL_INNER = "M0 0C-15 -7.2 -16.2 -32 -6.6 -40Q-2.4 -38.8 0 -34.4Q2.4 -38.8 6.6 -40C16.2 -32 15 -7.2 0 0Z";
const PETAL_ANGLES = [0, 72, 144, 216, 288];
const TICK_ANGLES = [0, 90, 180, 270];

// strokeScale afina los trazos para tamaños grandes (el saludo de sesión nueva); en la barra va con el trazo grueso.
export const HanamiMark = ({ sizePx, strokeScale = 1 }: { sizePx: number; strokeScale?: number }) => (
  <svg className="hanami-mark" width={sizePx} height={sizePx} viewBox="-104 -104 208 208" aria-hidden="true">
    <circle className="hm-ring" r="96" pathLength={1} fill="none" stroke="currentColor" strokeWidth={9 * strokeScale} transform="rotate(-90)" />
    {TICK_ANGLES.map((angle) => (
      <line key={angle} className="hm-tick" transform={`rotate(${angle})`} x1="0" y1="-96" x2="0" y2="-80" stroke="currentColor" strokeWidth={9 * strokeScale} />
    ))}
    <g className="hm-flower">
      <circle r="82" fill="none" />
      {PETAL_ANGLES.map((angle, index) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <g className="hm-petal" style={{ "--i": index } as CSSProperties}>
            <path d={PETAL} fill="#F0648F" stroke="currentColor" strokeWidth={6 * strokeScale} strokeLinejoin="round" />
            <path d={PETAL_INNER} transform="translate(0 -14)" fill="#F7A3BD" />
          </g>
        </g>
      ))}
      <circle className="hm-core" r="13" fill="currentColor" />
    </g>
  </svg>
);
