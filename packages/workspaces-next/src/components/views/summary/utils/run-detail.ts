import type { SummaryRun } from "../summary-types";
import { countLabel } from "./count-label";
import { formatUsd } from "./format-usd";

export const runDetail = (run: SummaryRun) =>
  [run.files ? `+${run.add} −${run.del} en ${countLabel(run.files, "archivo", "archivos")}` : "sin cambios en archivos", run.costUsd ? formatUsd(run.costUsd) : ""].filter(Boolean).join(" · ");
