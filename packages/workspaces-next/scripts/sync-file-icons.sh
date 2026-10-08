#!/bin/bash
# Refreshes public/file-icons from the latest Material Icon Theme (VS Code, MIT): the SVGs a name/extension/folder
# uses and map.json, the lookup that src/hooks/use-file-icons.ts reads.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
(cd "$tmp" && npm pack material-icon-theme --silent >/dev/null && tar xzf material-icon-theme-*.tgz)
rm -rf public/file-icons && mkdir -p public/file-icons
cp "$tmp"/package/icons/*.svg public/file-icons/ && cp "$tmp"/package/LICENSE public/file-icons/LICENSE
python3 - "$tmp/package/dist/material-icons.json" <<'PY'
import json, os, sys
m = json.load(open(sys.argv[1]))
defs = {k: os.path.basename(v["iconPath"])[:-4] for k, v in m["iconDefinitions"].items()}
have = {f[:-4] for f in os.listdir("public/file-icons") if f.endswith(".svg")}
ic = lambda k: defs.get(k) if defs.get(k) in have else None
out = {"file": ic(m["file"]), "folder": ic(m["folder"]), "folderOpen": ic(m["folderExpanded"]),
       "ext": {k: ic(v) for k, v in m["fileExtensions"].items() if ic(v)},
       "names": {k: ic(v) for k, v in m["fileNames"].items() if ic(v)},
       "folders": {k: [ic(v), ic(m["folderNamesExpanded"].get(k, "")) or ic(v)] for k, v in m["folderNames"].items() if ic(v)}}
json.dump(out, open("public/file-icons/map.json", "w"), separators=(",", ":"))
used = {out["file"], out["folder"], out["folderOpen"], *out["ext"].values(), *out["names"].values(), *(x for p in out["folders"].values() for x in p)}
for f in os.listdir("public/file-icons"):
    if f.endswith(".svg") and f[:-4] not in used: os.remove(f"public/file-icons/{f}")
PY
echo "public/file-icons: $(ls public/file-icons | wc -l) archivos"
