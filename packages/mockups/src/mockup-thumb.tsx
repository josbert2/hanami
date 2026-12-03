import { useEffect, useRef, useState } from "react";

// A real preview of a mockup for the lists: its capture when it has one, else the page itself drawn small (a
// sandboxed iframe, no scripts unless it is a React mockup, loaded lazily) at the desktop width it was made for, scaled to the thumb's width.
const THUMB_PAGE_WIDTH_PX = 1280;
const THUMB_PAGE_HEIGHT_PX = 960;

export const MockupThumb = ({ mockupId, hasCapture, kind }: { mockupId: string; hasCapture?: boolean; kind?: "html" | "react" }) => {
  const boxRef = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(0.05);
  useEffect(() => {
    const box = boxRef.current;
    if (hasCapture || !box) return;
    const observer = new ResizeObserver(([entry]) => entry && entry.contentRect.width && setScale(entry.contentRect.width / THUMB_PAGE_WIDTH_PX));
    observer.observe(box);
    return () => observer.disconnect();
  }, [hasCapture]);
  return (
    <span ref={boxRef} className="thumb has-preview" aria-hidden="true">
      {hasCapture ? (
        <img src={`/api/mockups/${mockupId}/captura`} alt="" loading="lazy" />
      ) : (
        <iframe src={`/api/mockups/${mockupId}`} title="" tabIndex={-1} loading="lazy" sandbox={kind === "react" ? "allow-scripts allow-same-origin" : ""} style={{ width: THUMB_PAGE_WIDTH_PX, height: THUMB_PAGE_HEIGHT_PX, transform: `scale(${scale})` }} />
      )}
    </span>
  );
};
