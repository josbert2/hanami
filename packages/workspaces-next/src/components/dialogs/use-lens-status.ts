import { useEffect, useState } from "react";
import { LENS_PROBE_TIMEOUT_MS } from "./dialogs-constants";
import type { LensInfo } from "./dialogs-types";

export type LensStatus = { state: "none" } | { state: "checking" } | { state: "up" | "down"; url: string };

// no-cors: any answer means the dev server is up; only a network error means it isn't.
export const useLensStatus = (url: string, lens: LensInfo | null | undefined) => {
  const [status, setStatus] = useState<LensStatus>({ state: "checking" });
  useEffect(() => {
    if (lens === undefined) return;
    if (!url) {
      setStatus({ state: "none" });
      return;
    }
    let isCurrent = true;
    setStatus({ state: "checking" });
    void fetch(url, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(LENS_PROBE_TIMEOUT_MS) })
      .then(
        () => true,
        () => false,
      )
      .then((isUp) => isCurrent && setStatus({ state: isUp ? "up" : "down", url }));
    return () => {
      isCurrent = false;
    };
  }, [url, lens]);
  return status;
};
