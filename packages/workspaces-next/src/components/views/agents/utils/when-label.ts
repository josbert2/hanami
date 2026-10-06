import { DAY_MS } from "../agents-constants";
import { dateLabel } from "./date-label";

export const whenLabel = (at: number | undefined) => {
  if (!at) return "";
  const time = new Date(at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
  const days = Math.round(
    (new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / DAY_MS,
  );
  return days === 0
    ? `hoy a las ${time}`
    : days === 1
      ? `ayer a las ${time}`
      : `el ${dateLabel(at)} a las ${time}`;
};
