import { useEffect, useRef } from "react";
import { mountGradientes } from "@/vendor/gradientes/embed";

/**
 * Fluent: el estudio de gradientes (josbert2/gradientes), montado en un Shadow DOM para que
 * sus estilos no se mezclen con los de Workspaces. El código vive en src/vendor/gradientes (node scripts/sync-gradientes.mjs).
 */
export const FluentView = () => {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    return mountGradientes(host);
  }, []);

  return <div ref={hostRef} className="fluent-host" />;
};
