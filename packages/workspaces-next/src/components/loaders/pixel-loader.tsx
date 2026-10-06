import { memo, useEffect, useRef, useState } from "react";
import { DOT_MATRIX_DOT_SIZE_PX, DOT_MATRIX_SIZE_PX, LOADER_CELL_COUNT } from "./loader-constants";
import { isCssLoader, loaderColorOf, useLoaderAppearance } from "./loader-appearance";
import { loadDotMatrix } from "./load-dot-matrix";

const CELLS = Array.from({ length: LOADER_CELL_COUNT }, (_, index) => index);

interface PixelLoaderProps {
  className?: string;
  loaderState?: string;
  fixed?: { pattern: string; swatch?: string };
  ariaLabel?: string;
}

const DotMatrixHost = ({ loaderId, colorId }: { loaderId: string; colorId: string }) => {
  const hostRef = useRef<HTMLSpanElement>(null);
  const [isReady, setIsReady] = useState(Boolean(window.LensDotMatrix));

  useEffect(() => {
    if (isReady) return;
    let isCancelled = false;
    void loadDotMatrix().then((api) => !isCancelled && setIsReady(Boolean(api)));
    return () => {
      isCancelled = true;
    };
  }, [isReady]);

  useEffect(() => {
    const host = hostRef.current;
    const api = window.LensDotMatrix;
    if (!isReady || !host || !api) return;
    const color = loaderColorOf(colorId);
    api.mount(host, loaderId, { size: DOT_MATRIX_SIZE_PX, dotSize: DOT_MATRIX_DOT_SIZE_PX, ...(color.solid ? { color: color.solid } : { colorPreset: color.id }) });
    return () => api.unmount(host);
  }, [isReady, loaderId, colorId]);

  return <span ref={hostRef} className="pixels-dmx" data-dmx-live="true" />;
};

// Legacy hydrateLoader as a component: the loader of its place (Trabajando uses the main one; another state can
// have its own or "none"), the color swatch, and a dot-matrix loader mounted inside when one is chosen.
export const PixelLoader = memo(({ className, loaderState, fixed, ariaLabel }: PixelLoaderProps) => {
  const appearance = useLoaderAppearance();
  const cells = CELLS.map((cell) => <i key={cell} />);
  const classes = className ? `pixels ${className}` : "pixels";
  const ariaProps = ariaLabel ? { "aria-label": ariaLabel } : { "aria-hidden": true };

  if (fixed) {
    return (
      <span className={classes} data-pattern={fixed.pattern} style={fixed.swatch ? { "--loader-swatch": fixed.swatch } : undefined} {...ariaProps}>
        {cells}
      </span>
    );
  }

  const ownLoader = loaderState && loaderState !== "working" ? appearance.stateLoaders[loaderState] : undefined;
  const loaderId = ownLoader || appearance.loader;
  const swatch = loaderColorOf(appearance.loaderColor).swatch;
  const isDotMatrix = loaderId !== "none" && !isCssLoader(loaderId);
  return (
    <span
      className={classes}
      {...ariaProps}
      style={{ "--loader-swatch": swatch }}
      data-pattern={isDotMatrix ? undefined : loaderId}
      data-dmx={isDotMatrix ? `${loaderId}:${appearance.loaderColor}` : undefined}
    >
      {cells}
      {isDotMatrix ? <DotMatrixHost key={`${loaderId}:${appearance.loaderColor}`} loaderId={loaderId} colorId={appearance.loaderColor} /> : null}
    </span>
  );
});
