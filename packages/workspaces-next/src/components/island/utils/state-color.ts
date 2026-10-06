import { appearanceText } from "@/components/notify/utils/read-appearance";
import { STATE_COLORS, STATE_TOKEN } from "../island-labels";

// With "unificar" on (Ajustes → Estados), each state takes the theme's --state-* color; otherwise the fixed one.
export const stateColor = (runState: string): string | undefined => {
  const token = STATE_TOKEN[runState];
  return appearanceText("stateUnify", "on") !== "off" && token ? `var(--state-${token})` : STATE_COLORS[runState];
};
