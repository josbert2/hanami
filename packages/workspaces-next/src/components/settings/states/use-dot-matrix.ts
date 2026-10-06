import { useEffect, useState } from "react";
import { loadDotMatrix } from "@/components/loaders/load-dot-matrix";

// The dot-matrix loaders of the lens aren't in index.html; the studio loads them the first time it shows.
export const useDotMatrix = () => {
  const [dotMatrix, setDotMatrix] = useState(() => window.LensDotMatrix ?? null);
  useEffect(() => {
    if (dotMatrix) return;
    let isCancelled = false;
    void loadDotMatrix().then((api) => !isCancelled && setDotMatrix(api));
    return () => {
      isCancelled = true;
    };
  }, [dotMatrix]);
  return dotMatrix;
};
