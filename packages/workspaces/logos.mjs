// Workspace logos for the web (sync.josbert.dev/envs): the page can't read the project folders, so each PC turns the
// favicons of its workspaces into a small PNG and keeps them in logos.json ({ workspaceId: data URL }), which travels
// through Lens Sync like any other store. Entries from workspaces that live on another PC are left alone.
import { execFile } from "node:child_process";
import { readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const LOGOS_FILE = join(homedir(), ".config", "react-scan-lens", "logos.json");
const LOGO_PX = 64;
const SVG_MAX_BYTES = 40_000;
const REFRESH_MS = 30 * 60 * 1000;

const readLogos = () => {
  try {
    const parsed = JSON.parse(readFileSync(LOGOS_FILE, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

// SVGs go as they are when small (no rasterizer needed); the rest, a 64 px PNG through ImageMagick (frame 0 of an .ico).
const logoDataUrl = async (file) => {
  if (extname(file).toLowerCase() === ".svg" && statSync(file).size <= SVG_MAX_BYTES) return `data:image/svg+xml;base64,${readFileSync(file).toString("base64")}`;
  const { stdout } = await run("convert", [`${file}[0]`, "-background", "none", "-resize", `${LOGO_PX}x${LOGO_PX}>`, "png:-"], { encoding: "buffer", timeout: 10000, maxBuffer: 4 * 1024 * 1024 });
  return `data:image/png;base64,${stdout.toString("base64")}`;
};

export const refreshWorkspaceLogos = async (workspaces, findFavicon) => {
  const logos = readLogos();
  let isChanged = false;
  for (const workspace of workspaces) {
    const file = workspace.path ? findFavicon(workspace.path) : null;
    let logo = null;
    try {
      logo = file ? await logoDataUrl(file) : null;
    } catch {}
    if (logo && logos[workspace.id] !== logo) {
      logos[workspace.id] = logo;
      isChanged = true;
    } else if (!file && logos[workspace.id]) {
      delete logos[workspace.id];
      isChanged = true;
    }
  }
  if (!isChanged) return;
  writeFileSync(`${LOGOS_FILE}.tmp`, JSON.stringify(logos));
  renameSync(`${LOGOS_FILE}.tmp`, LOGOS_FILE);
};

export const startWorkspaceLogos = (readWorkspaces, findFavicon) => {
  const refresh = () => void refreshWorkspaceLogos(readWorkspaces(), findFavicon).catch((error) => console.error("logos:", error.message));
  setTimeout(refresh, 5000);
  setInterval(refresh, REFRESH_MS);
};
