export const flashElement = (element: Element, color: string, durationMs: number) =>
  element.animate(
    [
      { outline: `2px solid ${color}`, outlineOffset: "4px" },
      { outline: "2px solid transparent", outlineOffset: "8px" },
    ],
    { duration: durationMs, easing: "ease-out" },
  );
