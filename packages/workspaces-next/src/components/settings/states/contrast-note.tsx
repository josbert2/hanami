import { MIN_CONTRAST, STATE_GROUND } from "./states-constants";
import { CheckIcon, WarnIcon } from "./studio-icons";
import { contrastRatio } from "./utils/contrast-ratio";
import { formatRatio } from "./utils/format-ratio";

export const ContrastNote = ({ hex }: { hex: string }) => {
  const ratio = contrastRatio(hex, STATE_GROUND);
  if (ratio < MIN_CONTRAST) {
    return (
      <div className="st-warn">
        <WarnIcon />
        {`Casi no se ve sobre ${STATE_GROUND} · ${formatRatio(ratio)}. Elige uno más claro.`}
      </div>
    );
  }
  return (
    <div className="st-contrast">
      <CheckIcon />
      <b>Se lee bien</b>
      {` sobre ${STATE_GROUND} · ${formatRatio(ratio)}`}
    </div>
  );
};

export const HexFormatWarning = () => (
  <div className="st-warn">
    <WarnIcon />
    Usa el formato #RRGGBB
  </div>
);
