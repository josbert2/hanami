// Bots: compañeros con nombre, mascota, memoria y automatizaciones que viven en una carpeta (como los de Orca). Por
// ahora solo la lista, para la fila de mascotas de la barra lateral; crear y abrir llegan con la pantalla de Bots.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const BOTS_FILE = join(homedir(), ".config", "react-scan-lens", "bots.json");

export const listBots = () => {
  try {
    const bots = JSON.parse(readFileSync(BOTS_FILE, "utf8"));
    return Array.isArray(bots) ? bots : [];
  } catch {
    return [];
  }
};
