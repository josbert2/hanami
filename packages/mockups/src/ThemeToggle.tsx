import { useEffect, useState } from "react";
import { SegIndicator } from "./SegIndicator";

const THEME_KEY = "lens-mockups-theme";
type Theme = "light" | "dark";

const apply = (theme: Theme) => document.documentElement.classList.toggle("dark", theme === "dark");

// Light or dark, like beUI's toggle: the switch itself goes through a view transition when the browser has one.
export const ThemeToggle = () => {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light"));
  useEffect(() => {
    apply(theme);
  }, [theme]);
  const pick = (next: Theme) => {
    localStorage.setItem(THEME_KEY, next);
    const swap = () => setTheme(next);
    const transition = (document as Document & { startViewTransition?: (callback: () => void) => unknown }).startViewTransition;
    if (transition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      transition.call(document, () => {
        apply(next);
        swap();
      });
    } else swap();
  };
  return (
    <div className="theme-toggle" role="radiogroup" aria-label="Tema">
      <SegIndicator />
      <button type="button" role="radio" aria-checked={theme === "light"} aria-label="Claro" onClick={() => pick("light")}>
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
        </svg>
      </button>
      <button type="button" role="radio" aria-checked={theme === "dark"} aria-label="Oscuro" onClick={() => pick("dark")}>
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        </svg>
      </button>
    </div>
  );
};
