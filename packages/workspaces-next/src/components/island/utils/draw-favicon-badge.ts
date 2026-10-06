export type FaviconBadge = "water" | "music" | `#${string}`;

// A red/amber/green dot for a state, a blue drop for water, a note for music (coordinates on the 64px icon).
export const drawFaviconBadge = (context: CanvasRenderingContext2D, badge: FaviconBadge | undefined) => {
  if (!badge) return;
  context.save();
  if (badge === "water") {
    context.fillStyle = "#38bdf8";
    context.beginPath();
    context.moveTo(50, 34);
    context.bezierCurveTo(50, 34, 62, 46, 62, 52);
    context.arc(50, 52, 12, 0, Math.PI, false);
    context.bezierCurveTo(38, 46, 50, 34, 50, 34);
    context.fill();
  } else if (badge === "music") {
    context.fillStyle = "#c6f432";
    context.beginPath();
    context.arc(46, 56, 6, 0, Math.PI * 2);
    context.fill();
    context.fillRect(50, 36, 3.5, 20);
    context.fillRect(50, 36, 10, 3.5);
  } else {
    context.fillStyle = "#111";
    context.beginPath();
    context.arc(52, 12, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = badge;
    context.beginPath();
    context.arc(52, 12, 8, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
};
