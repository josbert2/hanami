import { useEffect, useRef } from "react";
import { isCssLoader } from "@/components/loaders";
import { LOADER_CELL_COUNT } from "@/components/settings/appearance/appearance-constants";
import { STUDIO_DOT_MATRIX_DOT_SIZE_PX, STUDIO_DOT_MATRIX_SIZE_PX } from "./states-constants";
import type { LoaderPaint } from "./states-types";
import { studioLoaderPaint, studioLoaderSwatch } from "./utils/loader-paint";

const CELLS = Array.from({ length: LOADER_CELL_COUNT }, (_, index) => index);

interface StudioDotMatrixProps {
  loaderId: string;
  stateKey?: string;
  fixedColor?: string;
  paint: LoaderPaint;
}

const StudioDotMatrix = ({ loaderId, stateKey, fixedColor, paint }: StudioDotMatrixProps) => {
  const hostRef = useRef<HTMLSpanElement>(null);
  const paintKey = JSON.stringify(paint);
  useEffect(() => {
    const host = hostRef.current;
    const api = window.LensDotMatrix;
    if (!host || !api) return;
    api.mount(host, loaderId, { size: STUDIO_DOT_MATRIX_SIZE_PX, dotSize: STUDIO_DOT_MATRIX_DOT_SIZE_PX, ...paint });
    return () => api.unmount(host);
    // The paint is compared by value: a new object with the same colors doesn't remount the loader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaderId, paintKey]);
  return <span className="loader-pick-dmx" data-dmx-host={loaderId} data-dmx-key={fixedColor ? undefined : stateKey} data-dmx-color={fixedColor} ref={hostRef}></span>;
};

interface StudioLoaderProps {
  loaderId: string;
  stateKey: string;
  loaderColor: string;
  isLarge?: boolean;
  fixedSwatch?: string;
}

// The legacy studioLoader: a fixed loader (the app's hydration leaves it alone) in the draft's color.
export const StudioLoader = ({ loaderId, stateKey, loaderColor, isLarge = false, fixedSwatch }: StudioLoaderProps) => {
  if (!loaderId || loaderId === "none") return <span className="st-tag">Ninguno</span>;
  const className = isLarge ? "st-loader is-lg" : "st-loader";
  if (isCssLoader(loaderId)) {
    return (
      <span className={className} data-loader-fixed="">
        <span className="pixels" data-pattern={loaderId} style={{ "--loader-swatch": fixedSwatch ?? studioLoaderSwatch(loaderColor, stateKey) }}>
          {CELLS.map((cell) => (
            <i key={cell}></i>
          ))}
        </span>
      </span>
    );
  }
  return (
    <span className={className} data-loader-fixed="">
      <StudioDotMatrix loaderId={loaderId} stateKey={stateKey} fixedColor={fixedSwatch} paint={studioLoaderPaint(loaderColor, stateKey, fixedSwatch)} />
    </span>
  );
};
