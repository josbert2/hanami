import { BorderBeam, type BorderBeamColorVariant, type BorderBeamProps } from "border-beam";
import type { ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";

// Ajustes → Apariencia → Movimiento → Borde animado del composer: border-beam's glow around the box (a beam going
// round, one along the foot, or a soft breathing edge). Off, or in Modo lite, the box renders bare, exactly as before.
export const ComposerBeam = ({ children }: { children: ReactNode }) => {
  const { style, colors, isLite, scheme } = useAppearanceStore(
    useShallow((state) => ({ style: appearanceText(state.values, "composerBeam"), colors: appearanceText(state.values, "composerBeamColors"), isLite: state.values.lite === "on", scheme: state.values.scheme })),
  );
  if (style === "off" || isLite) return <>{children}</>;
  const theme = scheme === "light" ? "light" : scheme === "system" ? "auto" : "dark";
  return (
    <BorderBeam className="composer-beam" size={style as BorderBeamProps["size"]} colorVariant={colors as BorderBeamColorVariant} theme={theme}>
      {children}
    </BorderBeam>
  );
};
