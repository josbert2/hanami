#!/usr/bin/env bash
# Builds the Windows app from WSL: copies src-tauri to a Windows folder (cargo on a \\wsl$ path is slow and breaks
# build scripts) and compiles it there with Windows' own Rust. A debug build loads the UI from the Vite dev server in
# WSL (pnpm dev, http://localhost:5195), so UI changes need no rebuild.
#   bash scripts/build-windows.sh --check   → cargo check only
#   bash scripts/build-windows.sh --run     → debug build, then opens it
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
win_user="$(cmd.exe /c 'echo %USERNAME%' 2>/dev/null | tr -d '\r')"
win_dir="/mnt/c/Users/${win_user}/dev/captura"
mkdir -p "$win_dir"
rsync -a --delete --exclude target --exclude gen "$here/src-tauri" "$win_dir/"
win_path="$(wslpath -w "$win_dir")"
cd /mnt/c
case "${1:-}" in
  --check)
    cmd.exe /c "cd /d ${win_path}\\src-tauri && cargo check --color never"
    ;;
  --run)
    cmd.exe /c "taskkill /im captura.exe /f >nul 2>&1 & cd /d ${win_path}\\src-tauri && cargo build --color never"
    # Start-Process doesn't hand the app this shell's pipes (with `start` the script waited for the app to quit), and a
    # hidden window style hides the console a debug build opens.
    powershell.exe -NoProfile -Command "Start-Process -WindowStyle Hidden -FilePath '${win_path}\\src-tauri\\target\\debug\\captura.exe'"
    ;;
  *)
    echo "uso: build-windows.sh --check | --run" >&2
    exit 1
    ;;
esac
