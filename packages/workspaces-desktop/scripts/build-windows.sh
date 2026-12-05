#!/usr/bin/env bash
# Builds the Windows app from WSL: copies the sources to a Windows folder (cargo on a \\wsl$ path is slow and
# breaks build scripts) and runs the Tauri CLI there with Windows' own Rust and Node.
#   bash scripts/build-windows.sh          → the exe, then the setup (setup/: our own installer, with the exe inside)
#   bash scripts/build-windows.sh --nsis   → Tauri's NSIS installer instead
#   bash scripts/build-windows.sh --exe    → only the exe (faster, no installer)
#   bash scripts/build-windows.sh --run    → only the exe, then opens it
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
win_user="$(cmd.exe /c 'echo %USERNAME%' 2>/dev/null | tr -d '\r')"
win_dir="/mnt/c/Users/${win_user}/dev/workspaces-desktop"
mkdir -p "$win_dir"
rsync -a --delete --exclude target --exclude gen --exclude payload --exclude bundle "$here/src-tauri" "$here/ui" "$here/setup" "$win_dir/"
# The capture editor is the Linux app's; its CSP also lets it reach Tauri's IPC.
mkdir -p "$win_dir/ui/editor"
cp "$here/../workspaces-linux/src/editor/"editor.{html,css,js} "$win_dir/ui/editor/"
sed -i "s|default-src 'none';|default-src 'none'; connect-src ipc: http://ipc.localhost;|" "$win_dir/ui/editor/editor.html"
# So are the capture cards (bottom-left, like Captura's quick access).
mkdir -p "$win_dir/ui/quick"
cp "$here/../workspaces-linux/src/quick/"quick.{html,css,js} "$win_dir/ui/quick/"
sed -i "s|default-src 'none';|default-src 'none'; connect-src ipc: http://ipc.localhost;|" "$win_dir/ui/quick/quick.html"
win_path="$(wslpath -w "$win_dir")"
cd /mnt/c
case "${1:-}" in
  --exe | --run)
    cmd.exe /c "cd /d ${win_path}\\src-tauri && cargo build --release"
    exe="${win_path}\\src-tauri\\target\\release\\workspaces-desktop.exe"
    echo "exe: ${exe}"
    [ "${1:-}" = "--run" ] && cmd.exe /c start "" "${exe}"
    ;;
  --nsis)
    cmd.exe /c "cd /d ${win_path} && npx --yes @tauri-apps/cli@2 build"
    echo "instalador: ${win_path}\\src-tauri\\target\\release\\bundle\\nsis\\"
    ;;
  *)
    cmd.exe /c "cd /d ${win_path}\\src-tauri && npx --yes @tauri-apps/cli@2 build --no-bundle"
    # What the app runs without WSL, zipped into the setup: Node, the backend with its packages (Claude's own binary
    # aside, ~360 MB: the setup downloads it) and the built UI.
    bundle="$win_dir/bundle"
    mkdir -p "$bundle/runtime" "$bundle/backend"
    rm -f "$bundle/runtime/node.exe"
    cp "$(wslpath "$(cmd.exe /c 'where node' 2>/dev/null | head -1 | tr -d '\r')")" "$bundle/runtime/node.exe"
    rsync -a --delete --exclude node_modules --exclude package-lock.json --exclude README.md "$here/../workspaces/" "$bundle/backend/"
    if ! cmp -s "$here/../workspaces/package.json" "$bundle/backend-package.json"; then
      cmd.exe /c "cd /d $(wslpath -w "$bundle/backend") && npm install --omit=dev --no-audit --no-fund --omit=optional"
      cp "$here/../workspaces/package.json" "$bundle/backend-package.json"
    fi
    rm -rf "$bundle/backend/node_modules/@anthropic-ai/claude-agent-sdk-"*
    sed -n 's/.*"@anthropic-ai\/claude-agent-sdk-win32-x64": "\(.*\)".*/\1/p' "$bundle/backend/node_modules/@anthropic-ai/claude-agent-sdk/package.json" > "$bundle/claude-version.txt"
    vp="$(ls -d "$here"/../../node_modules/.pnpm/vite-plus@*/node_modules/vite-plus/bin/vp | head -1)"
    (cd "$here/../workspaces-next" && node "$vp" build --outDir /tmp/workspaces-app-dist --emptyOutDir >/dev/null)
    rsync -a --delete /tmp/workspaces-app-dist/ "$bundle/app/"
    fonts="$(ls -d "$here"/../../node_modules/.pnpm/@excalidraw+excalidraw@*/node_modules/@excalidraw/excalidraw/dist/prod/fonts | head -1)"
    mkdir -p "$bundle/app/excalidraw-assets/fonts"
    rsync -a --delete "$fonts/" "$bundle/app/excalidraw-assets/fonts/"
    cp "$win_dir/src-tauri/target/release/workspaces-desktop.exe" "$bundle/"
    mkdir -p "$win_dir/setup/payload"
    rm -f "$win_dir/setup/payload/payload.zip"
    cmd.exe /c "cd /d $(wslpath -w "$bundle") && tar.exe -a -cf ..\\setup\\payload\\payload.zip workspaces-desktop.exe claude-version.txt runtime backend app"
    cmd.exe /c "cd /d ${win_path}\\setup && npx --yes @tauri-apps/cli@2 build --no-bundle"
    version="$(sed -n 's/^version = "\(.*\)"/\1/p' "$here/setup/Cargo.toml")"
    # The setup, then the zip and its length and mark at the end (see setup/src/main.rs, read_payload).
    out="$win_dir/Workspaces-Setup-${version}.exe"
    cat "$win_dir/setup/target/release/workspaces-setup.exe" "$win_dir/setup/payload/payload.zip" > "$out"
    python3 -c "import struct,sys,os; sys.stdout.buffer.write(struct.pack('<Q', os.path.getsize(sys.argv[1])) + b'WSPAYLD1')" "$win_dir/setup/payload/payload.zip" >> "$out"
    echo "instalador: ${win_path}\\Workspaces-Setup-${version}.exe"
    ;;
esac
