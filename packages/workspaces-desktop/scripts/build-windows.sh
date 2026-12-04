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
rsync -a --delete --exclude target --exclude gen --exclude payload "$here/src-tauri" "$here/ui" "$here/setup" "$win_dir/"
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
    mkdir -p "$win_dir/setup/payload"
    cp "$win_dir/src-tauri/target/release/workspaces-desktop.exe" "$win_dir/setup/payload/"
    cmd.exe /c "cd /d ${win_path}\\setup && npx --yes @tauri-apps/cli@2 build --no-bundle"
    version="$(sed -n 's/^version = "\(.*\)"/\1/p' "$here/setup/Cargo.toml")"
    cp "$win_dir/setup/target/release/workspaces-setup.exe" "$win_dir/Workspaces-Setup-${version}.exe"
    echo "instalador: ${win_path}\\Workspaces-Setup-${version}.exe"
    ;;
esac
