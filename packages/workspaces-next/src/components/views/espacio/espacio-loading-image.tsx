import { useState } from "react";

// Una imagen de Espacio con su placeholder: mientras baja se ve un bloque con un brillo que pasa, y al terminar la
// imagen aparece con un fundido. Si falla, queda el bloque con el ícono de imagen rota.
export const LoadingImage = ({ src, alt = "", className, eager = false }: { src: string; alt?: string; className: string; eager?: boolean }) => {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  return (
    <span className={`esp-shimmer ${className}`} data-state={state}>
      <img
        src={src}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        onLoad={() => setState("ready")}
        onError={() => setState("failed")}
        ref={(image) => {
          if (image?.complete && image.naturalWidth && state === "loading") setState("ready");
        }}
      />
    </span>
  );
};
