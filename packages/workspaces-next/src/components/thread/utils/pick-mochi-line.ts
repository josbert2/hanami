import { MOCHI_LINES } from "../thread-constants";

export const pickMochiLine = (kind: string, workspaceName: string) => {
  const lines = MOCHI_LINES[kind] ?? MOCHI_LINES.idle ?? [];
  const line = lines[Math.floor(Math.random() * lines.length)] ?? "";
  return line.replace("{ws}", workspaceName || "este proyecto");
};
