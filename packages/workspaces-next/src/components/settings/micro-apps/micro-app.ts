import type { View } from "@/views";

export interface MicroApp {
  id: string;
  name: string;
  tagline: string;
  description: string;
  iconUrl: string;
  cover: string;
  version: string;
  platforms: string;
  /** Sin repo todavia: no se muestra "Ver repo". */
  repoUrl?: string;
  downloadUrl: string | null;
  /** Si la app vive dentro de Workspaces, la vista que abre el botón "Abrir". */
  view?: View;
  /** Si es una web que corre aparte, "Abrir" la abre en otra pestaña. */
  webUrl?: string;
}
