import type { ReactNode } from "react";
import type { View } from "@/views";

export interface RailItem {
  view: View;
  title: string;
  label: string;
  icon: ReactNode;
}

export const RAIL_ITEMS: RailItem[] = [
  {
    view: "summary",
    title: "Resumen del día",
    label: "Resumen",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="4"></circle><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"></path></svg>,
  },
  {
    view: "workspaces",
    title: "Workspaces",
    label: "Proyectos",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect></svg>,
  },
  {
    view: "knowledge",
    title: "Contexto del workspace",
    label: "Contexto",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><circle cx="5" cy="12" r="2.5"></circle><circle cx="19" cy="5" r="2.5"></circle><circle cx="19" cy="19" r="2.5"></circle><path d="M7.5 12H12V5h4.5M12 12v7h4.5"></path></svg>,
  },
  {
    view: "agents",
    title: "Agentes",
    label: "Agentes",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><rect x="4" y="7" width="16" height="13" rx="5"></rect><path d="M12 7V4M9.5 13v1.5M14.5 13v1.5M2 13v2M22 13v2"></path></svg>,
  },
  {
    view: "board",
    title: "Tablero del workspace",
    label: "Tablero",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="4" width="5" height="16" rx="1.5"></rect><rect x="10" y="4" width="5" height="11" rx="1.5"></rect><rect x="17" y="4" width="4" height="7" rx="1.5"></rect></svg>,
  },
  {
    view: "panel",
    title: "Panel de trabajo",
    label: "Panel",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 3v18h18"></path><path d="M7 15l4-4 3 3 5-6"></path></svg>,
  },
  {
    view: "office",
    title: "Oficina de agentes",
    label: "Oficina",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 21V8l9-5 9 5v13"></path><path d="M9 21v-6h6v6M8 11h.01M16 11h.01"></path></svg>,
  },
  {
    view: "director",
    title: "Director: lo que sabe de cada proyecto",
    label: "Director",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"></path><path d="M9 3v15M15 6v15"></path></svg>,
  },
  {
    view: "tabs",
    title: "Pestañas guardadas",
    label: "Pestañas",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 8a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"></path><path d="M8 13h8"></path></svg>,
  },
  {
    view: "copy",
    title: "Copiar secciones de una web (section-grab)",
    label: "Copiar",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="4" width="18" height="16" rx="2"></rect><path d="M3 9h18"></path><rect x="7" y="12" width="10" height="5" rx="1" strokeDasharray="2 2"></rect></svg>,
  },
  {
    view: "fluent",
    title: "Fluent: gradientes animados para exportar",
    label: "Fluent",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 15c3-5 6-5 9 0s6 5 9 0"></path><path d="M3 9c3-5 6-5 9 0s6 5 9 0"></path></svg>,
  },
  {
    view: "backgrounds",
    title: "Fondos: shaders en vivo para crear fondos",
    label: "Fondos",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="3" width="18" height="18" rx="4"></rect><path d="M3 15c4-4 8 2 12-2 2.4-2.4 4-2 6-1"></path><circle cx="8.5" cy="8.5" r="1.5"></circle></svg>,
  },
  {
    view: "studio",
    title: "Estudio de mockups",
    label: "Estudio",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="4" width="8" height="12" rx="1.5"></rect><rect x="13" y="4" width="8" height="7" rx="1.5"></rect><path d="M13 15h8M13 19h5M3 20h8"></path></svg>,
  },
  {
    view: "mockups",
    title: "Mockups: historial por workspace, variantes y cambios en vivo",
    label: "Mockups",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><rect x="3" y="3" width="18" height="5" rx="1.5"></rect><rect x="3" y="11" width="11" height="10" rx="1.5"></rect><path d="M17 11h4M17 15h4M17 19h4"></path></svg>,
  },
  {
    view: "doop",
    title: "Diseño: el lienzo de Doop donde los agentes diseñan contigo",
    label: "Diseño",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 20l4-1 10.5-10.5a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"></path><path d="M13.5 7.5l3 3M4 4h5M4 8h3"></path></svg>,
  },
  {
    view: "riser",
    title: "Riser: videos hablados con callouts, subtítulos y cierre",
    label: "Riser",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><rect x="6" y="2.5" width="12" height="19" rx="2.5"></rect><path d="m10.5 9 4 3-4 3z"></path></svg>,
  },
  {
    view: "notes",
    title: "Notas",
    label: "Notas",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 4h14a1 1 0 0 1 1 1v10l-5 5H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z"></path><path d="M15 20v-4a1 1 0 0 1 1-1h4M8 9h8M8 13h5"></path></svg>,
  },
  {
    view: "ecosistema",
    title: "Ecosistema: tus apps con su web y su GitHub",
    label: "Ecosistema",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><path d="m12 3 9 5-9 5-9-5z"></path><path d="m3 13 9 5 9-5"></path></svg>,
  },
  {
    view: "transfer",
    title: "Transferir archivos por wifi",
    label: "Transferir",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><path d="M7 7h11l-3-3M17 17H6l3 3"></path></svg>,
  },
  {
    view: "attachments",
    title: "Adjuntos",
    label: "Adjuntos",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"></path></svg>,
  },
];

export const RAIL_SETTINGS_ITEM: RailItem = {
    view: "settings",
    title: "Configuración",
    label: "Ajustes",
    icon: <svg viewBox="0 0 24 24" width="18" height="18"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"></path><circle cx="12" cy="12" r="3"></circle></svg>,
  };

// Iconsax "cat", linear.
export const NALA_LINK_ICON = <svg viewBox="0 0 24 24" width="18" height="18"><path d="M20.55 13.59c-.37 1.58-.92 2.98-1.64 4.16-.73 1.18-1.6 2.13-2.6 2.82-1.27.88-2.75 1.33-4.31 1.33s-3.04-.45-4.31-1.33c-1-.69-1.87-1.64-2.6-2.82-.72-1.18-1.27-2.58-1.64-4.16-.32-1.39-.38-2.63-.16-3.72.17-.88.52-1.66 1.05-2.33.88-1.12 2.23-1.91 4.03-2.35 1.05-.26 2.26-.4 3.63-.42h.02c3.69.05 6.27.98 7.66 2.76 1.17 1.5 1.47 3.53.88 6.05Z" /><path d="M8.36 5.2C6.55 5.64 5.2 6.42 4.33 7.55c-.52.67-.87 1.45-1.05 2.33-.26-.97-1.07-4.35-.65-6.96.1-.59.71-.95 1.28-.78 1.19.35 3.16 1.19 4.45 3.06ZM15.63 5.2c1.81.44 3.16 1.22 4.03 2.35.52.67.87 1.45 1.05 2.33.26-.97 1.07-4.35.65-6.96-.1-.59-.71-.95-1.28-.78-1.19.35-3.16 1.19-4.45 3.06Z" /><path d="M13.88 15.28c-.25.81-1.02 1.55-1.88 1.55s-1.64-.76-1.9-1.59c-.11-.37.04-.77.36-.99.44-.3.97-.46 1.53-.46s1.06.15 1.5.43c.35.23.51.65.38 1.05Z" /></svg>;

export const MOCHI_LINK_ICON = <svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"></path></svg>;
