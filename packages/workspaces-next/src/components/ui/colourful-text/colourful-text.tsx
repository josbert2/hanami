import type { CSSProperties } from "react";
import "./colourful-text.css";

// The word is painted with one soft gradient that walks the palette and keeps flowing through the letters, slow
// enough to read as light, not as a rainbow. It sweeps in from the left when it appears. CSS only; still with
// reduced motion, and the text stays real text for screen readers and selection.
interface ColourfulTextProps {
  text: string;
  /** How long the gradient takes to cross the word once, in ms. */
  duration?: number;
  className?: string;
}

export const ColourfulText = ({ text, duration = 7000, className }: ColourfulTextProps) => (
  <span className={`colourful-text${className ? ` ${className}` : ""}`} data-slot="colourful-text" style={{ "--ct-duration": `${duration}ms` } as CSSProperties}>
    {text}
  </span>
);
