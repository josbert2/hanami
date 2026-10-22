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
  {
    id: "colis",
    name: "colis",
    tagline: "Paletas curadas para diseñar con IA",
    description: "12.8k paletas de Color Hunt y Coolors, generador, colores de una imagen, visualizador, escalas de Tailwind, contraste y ficha de cada color. API para que la IA no invente colores.",
    iconUrl: "/micro-apps/colis.svg",
    cover:
      "radial-gradient(circle at 15% 25%, #FF7F50 0%, transparent 50%), radial-gradient(circle at 85% 20%, #FFD166 0%, transparent 50%), radial-gradient(circle at 20% 95%, #06D6A0 0%, transparent 55%), radial-gradient(circle at 90% 90%, #118AB2 0%, transparent 55%), #151515",
    version: "0.1.0",
    platforms: "Web",
    repoUrl: "https://github.com/josbert2/colis",
    downloadUrl: null,
    webUrl: "http://localhost:4380",
  },
  {
    id: "trazo",
    name: "trazo",
    tagline: "De píxeles a vectores",
    description: "Vectoriza logos, ilustraciones, fotos y dibujos de línea. Retoque del mapa de colores, degradados suaves, trazo central, lotes con historial y exportación a SVG, PDF, EPS y PNG. También tiene CLI y API.",
    iconUrl: "/micro-apps/trazo.svg",
    cover:
      "radial-gradient(circle at 18% 22%, #2B59FF 0%, transparent 52%), radial-gradient(circle at 85% 25%, #F6F6F4 0%, transparent 40%), radial-gradient(circle at 70% 100%, #5B7FFF 0%, transparent 55%), #121211",
    version: "0.1.0",
    platforms: "Web",
    downloadUrl: null,
    webUrl: "http://localhost:4390",
  },
];
