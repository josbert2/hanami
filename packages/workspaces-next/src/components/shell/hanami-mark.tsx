// Marca de Hanami: círculo con cuatro marcas de registro y la flor de cerezo (la misma de la landing).
const PETAL = "M0 0C-32.38 -12.6 -34.97 -56 -14.25 -70Q-5.18 -67.9 0 -60.2Q5.18 -67.9 14.25 -70C34.97 -56 32.38 -12.6 0 0Z";
const PETAL_ANGLES = [0, 72, 144, 216, 288];
const TICK_ANGLES = [0, 90, 180, 270];

export const HanamiMark = ({ sizePx }: { sizePx: number }) => (
  <svg className="hanami-mark" width={sizePx} height={sizePx} viewBox="-104 -104 208 208" aria-hidden="true">
    <circle r="94" fill="none" stroke="currentColor" strokeWidth="11" />
    {TICK_ANGLES.map((angle) => (
      <line key={angle} transform={`rotate(${angle})`} x1="0" y1="-94" x2="0" y2="-74" stroke="currentColor" strokeWidth="11" />
    ))}
    {PETAL_ANGLES.map((angle) => (
      <path key={angle} transform={`rotate(${angle})`} d={PETAL} fill="#F0648F" />
    ))}
    {PETAL_ANGLES.map((angle) => (
      <path key={angle} transform={`rotate(${angle})`} d={PETAL} fill="none" stroke="currentColor" strokeWidth="8" strokeLinejoin="round" />
    ))}
    <circle r="11" fill="currentColor" />
  </svg>
);
