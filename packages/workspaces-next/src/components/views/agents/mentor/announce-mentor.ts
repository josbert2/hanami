import { notify } from "@/components/notify/notify";
import type { MentorReport } from "../agents-types";
import { plural } from "../utils/plural";

export const announceMentor = (report: MentorReport | null) => {
  if (!report) return;
  if (report.error)
    return notify({ kind: "error", title: "El Mentor no terminó", body: report.error });
  notify({
    kind: "info",
    title: "El Mentor terminó",
    body: `Leyó ${plural(report.sessionsRead, "sesión", "sesiones")} e hizo ${plural(report.suggestions, "sugerencia", "sugerencias")}.`,
  });
};
