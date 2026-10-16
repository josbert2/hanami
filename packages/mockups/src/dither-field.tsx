import { useEffect, useRef } from "react";

// beUI's image-generation surface (beui.dev/components/agents/image-generation): a grid of dots pushed away from a
// focus that drifts on its own and follows a fine pointer. Plain canvas, no motion library.
const DOT_GAP_PX = 10;
const TWO_PI = Math.PI * 2;
const BASE_ALPHA = 0.17;
const BASE_DOT_RADIUS = 0.65;
const MAX_FOCUS_RADIUS_PX = 280;
const MAX_PIXEL_RATIO = 1.5;

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const canHover = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

export const DitherField = ({ interactive = true, dotGap = DOT_GAP_PX }: { interactive?: boolean; dotGap?: number }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const reduce = prefersReducedMotion();
    const pointerEnabled = interactive && canHover() && !reduce;
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, inside: false };
    let frame = 0;
    let width = 0;
    let height = 0;
    let dotColor = "currentColor";

    // The still grid is drawn once into a layer; each frame copies it and redraws only the circle around the focus,
    // where the dots move. Keeps a full-window surface smooth (a few hundred dots per frame instead of thousands).
    const baseLayer = document.createElement("canvas");
    const baseContext = baseLayer.getContext("2d");
    let pixelRatio = 1;
    let columns = 0;
    let rows = 0;
    let offsetX = 0;
    let offsetY = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || 208;
      height = rect.height || 208;
      pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
      canvas.width = baseLayer.width = Math.round(width * pixelRatio);
      canvas.height = baseLayer.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      dotColor = window.getComputedStyle(canvas).color;
      pointer.x = pointer.targetX = width / 2;
      pointer.y = pointer.targetY = height / 2;
      columns = Math.ceil(width / dotGap) + 1;
      rows = Math.ceil(height / dotGap) + 1;
      offsetX = (width - (columns - 1) * dotGap) / 2;
      offsetY = (height - (rows - 1) * dotGap) / 2;
      if (!baseContext) return;
      baseContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      baseContext.clearRect(0, 0, width, height);
      baseContext.fillStyle = dotColor;
      baseContext.globalAlpha = BASE_ALPHA;
      baseContext.beginPath();
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const anchorX = offsetX + column * dotGap;
          const anchorY = offsetY + row * dotGap;
          baseContext.moveTo(anchorX + BASE_DOT_RADIUS, anchorY);
          baseContext.arc(anchorX, anchorY, BASE_DOT_RADIUS, 0, TWO_PI);
        }
      }
      baseContext.fill();
      baseContext.globalAlpha = 1;
    };

    const draw = (time: number) => {
      if (!pointer.inside) {
        pointer.targetX = width / 2 + (reduce ? 0 : Math.sin(time / 1700) * width * 0.12);
        pointer.targetY = height / 2 + (reduce ? 0 : Math.cos(time / 2100) * height * 0.1);
      }
      const follow = reduce ? 1 : pointer.inside ? 0.16 : 0.045;
      pointer.x += (pointer.targetX - pointer.x) * follow;
      pointer.y += (pointer.targetY - pointer.y) * follow;

      const radius = Math.min(MAX_FOCUS_RADIUS_PX, Math.max(Math.min(width, height) * 0.38, Math.max(width, height) * 0.3));
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(baseLayer, 0, 0);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      // The focus circle: cleared from the still grid, then drawn with every dot pushed out and brighter.
      const clearRadius = radius + dotGap;
      context.save();
      context.beginPath();
      context.arc(pointer.x, pointer.y, clearRadius, 0, TWO_PI);
      context.clip();
      context.clearRect(pointer.x - clearRadius, pointer.y - clearRadius, clearRadius * 2, clearRadius * 2);
      context.restore();

      context.fillStyle = dotColor;
      const firstColumn = Math.max(0, Math.floor((pointer.x - clearRadius - offsetX) / dotGap));
      const lastColumn = Math.min(columns - 1, Math.ceil((pointer.x + clearRadius - offsetX) / dotGap));
      const firstRow = Math.max(0, Math.floor((pointer.y - clearRadius - offsetY) / dotGap));
      const lastRow = Math.min(rows - 1, Math.ceil((pointer.y + clearRadius - offsetY) / dotGap));
      for (let row = firstRow; row <= lastRow; row += 1) {
        for (let column = firstColumn; column <= lastColumn; column += 1) {
          const anchorX = offsetX + column * dotGap;
          const anchorY = offsetY + row * dotGap;
          const deltaX = anchorX - pointer.x;
          const deltaY = anchorY - pointer.y;
          const distance = Math.hypot(deltaX, deltaY);
          if (distance > clearRadius) continue;
          const proximity = Math.max(0, 1 - distance / radius);
          const influence = proximity * proximity * (3 - 2 * proximity);
          const displacement = influence * influence * 9;
          const directionX = distance > 0 ? deltaX / distance : 0;
          const directionY = distance > 0 ? deltaY / distance : 0;
          context.globalAlpha = BASE_ALPHA + influence * 0.72;
          context.beginPath();
          context.arc(anchorX + directionX * displacement, anchorY + directionY * displacement, BASE_DOT_RADIUS + influence * 0.85, 0, TWO_PI);
          context.fill();
        }
      }
      context.globalAlpha = 1;
      if (!reduce) frame = window.requestAnimationFrame(draw);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!pointerEnabled) return;
      const rect = canvas.getBoundingClientRect();
      pointer.inside = true;
      pointer.targetX = event.clientX - rect.left;
      pointer.targetY = event.clientY - rect.top;
    };
    const onPointerLeave = () => {
      pointer.inside = false;
    };

    const observer = new ResizeObserver(resize);
    resize();
    observer.observe(canvas);
    canvas.addEventListener("pointermove", onPointerMove, { passive: true });
    canvas.addEventListener("pointerleave", onPointerLeave);
    draw(0);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [interactive, dotGap]);

  return <canvas ref={canvasRef} className="dither-field" aria-hidden="true" />;
};

// The small mark beside the status: four squares turning while it works, a check when done, a ! on error.
export const DitherMark = ({ status }: { status: string }) => {
  if (status === "complete")
    return (
      <svg className="dither-mark" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
        <path d="m5 12.5 4.5 4.5L19 7.5" />
      </svg>
    );
  if (status === "error")
    return (
      <svg className="dither-mark" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5M12 16.5v.01" />
      </svg>
    );
  return (
    <span className="dither-mark is-spinning" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
};
