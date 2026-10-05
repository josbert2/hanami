// Indexes the Gather Town asset bank (community pack, kept outside the repo in ~/.local/share/react-scan-lens/gather)
// into catalog.json beside it: every sprite with its size in pixels and tiles, and what its name says — the base
// object, color and facing — so the Oficina can pick furniture by name and a picker can search the whole bank.
// Run: node tools/gather-catalog.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const ROOT = join(homedir(), ".local", "share", "react-scan-lens", "gather");
const FACINGS = ["down", "up", "left", "right"];
const COLORS = new Set(["black", "white", "grey", "gray", "darkgrey", "lightgrey", "blue", "lightblue", "darkblue", "navy", "teal", "cyan", "green", "lightgreen", "darkgreen", "mint", "olive", "yellow", "gold", "orange", "red", "darkred", "pink", "purple", "lavender", "brown", "beige", "tan", "cream", "darkwood", "lightwood", "wood", "copper", "darkcopper", "silver", "rainbow"]);

const pngSize = (file) => {
  const header = readFileSync(file).subarray(16, 24);
  return { w: header.readUInt32BE(0), h: header.readUInt32BE(4) };
};

const entries = [];
for (const kind of ["objects", "assets", "avatars"]) {
  for (const name of readdirSync(join(ROOT, kind))) {
    if (!name.toLowerCase().endsWith(".png")) continue;
    const { w, h } = pngSize(join(ROOT, kind, name));
    const stem = name.slice(0, -4);
    const words = stem.replace(/\[[^\]]*\]/g, " ").replace(/[^a-z0-9]+/gi, " ").trim().toLowerCase().split(/\s+/).filter(Boolean);
    entries.push({
      kind,
      file: `${kind}/${name}`,
      name: stem,
      w,
      h,
      tiles: [Math.max(1, Math.round(w / 32)), Math.max(1, Math.round(h / 32))],
      facing: FACINGS.find((facing) => words.includes(facing)) ?? null,
      color: words.find((word) => COLORS.has(word)) ?? null,
      base: words.filter((word) => !FACINGS.includes(word) && !COLORS.has(word) && !/^\d+x\d+$/.test(word)).join(" "),
    });
  }
}
writeFileSync(join(ROOT, "catalog.json"), JSON.stringify({ generatedAt: new Date().toISOString(), count: entries.length, entries }));
console.log(`${entries.length} sprites → ${join(ROOT, "catalog.json")}`);
