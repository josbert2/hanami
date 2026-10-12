import type { MicroApp } from "./micro-app";

export const MICRO_APPS: MicroApp[] = [
  {
    id: "mochi-capture",
    name: "Mochi Capture",
    tagline: "Capturas y grabaciones de pantalla",
    description: "Anotaciones, fondos, zooms automáticos, biblioteca con búsqueda y enlaces para compartir.",
    iconUrl: "/micro-apps/mochi-capture.png",
    cover:
      "radial-gradient(circle at 15% 20%, #38BDF8 0%, transparent 55%), radial-gradient(circle at 85% 30%, #818CF8 0%, transparent 50%), radial-gradient(circle at 60% 100%, #22D3EE 0%, transparent 60%), #0B1A33",
    version: "0.1.0",
    platforms: "Windows",
    repoUrl: "https://github.com/josbert2/captura",
    downloadUrl: "https://github.com/josbert2/captura/releases/latest/download/Captura_0.1.0_x64-setup.exe",
  },
  {
    id: "gradientes",
    name: "Gradientes",
    tagline: "Estudio de gradientes animados",
    description: "31 tipos, 352 presets, texto e imagen sobre el lienzo y exportación a PNG, MP4, SVG, CSS y React. Vive en la vista Fluent.",
    iconUrl: "/micro-apps/gradientes.svg",
    cover:
      "radial-gradient(circle at 18% 22%, #EAF4FC 0%, transparent 50%), radial-gradient(circle at 82% 28%, #1E50A2 0%, transparent 55%), radial-gradient(circle at 30% 95%, #F09199 0%, transparent 55%), radial-gradient(circle at 88% 90%, #895B8A 0%, transparent 55%), #B9A6C9",
    version: "0.1.0",
    platforms: "Web",
    repoUrl: "https://github.com/josbert2/gradientes",
    downloadUrl: null,
    view: "fluent",
  },
];
