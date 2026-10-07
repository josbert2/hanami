import { formatWhen } from "@/utils/format-when";
import { clockLabel } from "./clock-label";

export const sinceLabel = (since: number) => (new Date(since).toDateString() === new Date().toDateString() ? `las ${clockLabel(since)}` : formatWhen(since));
