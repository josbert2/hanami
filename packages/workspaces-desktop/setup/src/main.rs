// Workspaces' own installer: one exe with the app inside (payload/, copied there by scripts/build-windows.sh) and a
// page of its own (ui/) instead of NSIS' wizard. It installs per user, no admin: the exe to
// %LOCALAPPDATA%\Workspaces, a Start menu (and optionally desktop) shortcut, and the "Apps" entry under the same
// registry key the old NSIS installer used, so installing over it just updates. Copied as uninstall.exe it uninstalls.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use std::io::Write;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;

use serde::Serialize;
use tauri::{Emitter, Manager, Window};
use tauri_plugin_dialog::DialogExt;
use winreg::enums::HKEY_CURRENT_USER;
use winreg::RegKey;

const PAYLOAD: &[u8] = include_bytes!("../payload/workspaces-desktop.exe");
const VERSION: &str = env!("CARGO_PKG_VERSION");
const APP_EXE: &str = "workspaces-desktop.exe";
const UNINSTALL_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\Workspaces";
const NO_WINDOW: u32 = 0x0800_0000;
const DETACHED: u32 = 0x0000_0008;

// The folder an uninstall leaves behind: it holds the running uninstall.exe, so it goes once the window closes.
struct Leftover(Mutex<Option<PathBuf>>);

#[derive(Serialize)]
struct Info {
    mode: &'static str,
    version: &'static str,
    dir: String,
    installed: Option<String>,
}

#[derive(Clone, Serialize)]
struct Progress {
    label: &'static str,
    pct: u32,
}

fn uninstalling() -> bool {
    std::env::args().any(|a| a == "--uninstall")
        || std::env::current_exe()
            .ok()
            .and_then(|p| p.file_name().map(|n| n.to_string_lossy().eq_ignore_ascii_case("uninstall.exe")))
            .unwrap_or(false)
}

fn default_dir() -> PathBuf {
    let local = std::env::var("LOCALAPPDATA").unwrap_or_else(|_| r"C:\Users\Public".into());
    Path::new(&local).join("Workspaces")
}

// Where it is installed now (the registry entry, as NSIS wrote it: quoted).
fn installed_dir() -> Option<PathBuf> {
    let key = RegKey::predef(HKEY_CURRENT_USER).open_subkey(UNINSTALL_KEY).ok()?;
    let dir: String = key.get_value("InstallLocation").ok()?;
    Some(PathBuf::from(dir.trim_matches('"')))
}

fn installed_version() -> Option<String> {
    let key = RegKey::predef(HKEY_CURRENT_USER).open_subkey(UNINSTALL_KEY).ok()?;
    key.get_value("DisplayVersion").ok().or_else(|| Some(String::new()))
}

fn hidden(cmd: &str, args: &[&str]) -> Result<(), String> {
    let out = Command::new(cmd)
        .args(args)
        .creation_flags(NO_WINDOW)
        .stdin(Stdio::null())
        .output()
        .map_err(|e| format!("{cmd}: {e}"))?;
    if out.status.success() {
        Ok(())
    } else {
        Err(String::from_utf8_lossy(&out.stderr).trim().to_string())
    }
}

fn powershell(script: &str) -> Result<(), String> {
    hidden("powershell.exe", &["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script])
}

fn ps_quote(s: &str) -> String {
    format!("'{}'", s.replace('\'', "''"))
}

// Closes Workspaces if it is open, so its exe can be replaced or removed. Only the exe: its servers in WSL keep
// running (sessions included) and the updated app picks them up. Uninstalling stops them too, by the pid files the
// app writes when it starts them.
fn close_app(stop_servers: bool) {
    let _ = hidden("taskkill.exe", &["/F", "/IM", APP_EXE]);
    if stop_servers {
        let _ = hidden(
            "wsl.exe",
            &["-d", "Ubuntu", "-e", "bash", "-c",
              "for f in /tmp/workspaces-desktop-*.pid; do [ -f \"$f\" ] && kill -TERM -- -$(cat \"$f\") 2>/dev/null; rm -f \"$f\"; done"],
        );
    }
    std::thread::sleep(Duration::from_millis(600));
}

const START_MENU_LINK: &str = "[Environment]::GetFolderPath('Programs') + '\\Workspaces.lnk'";
const DESKTOP_LINK: &str = "[Environment]::GetFolderPath('DesktopDirectory') + '\\Workspaces.lnk'";

fn shortcut(link: &str, exe: &Path, dir: &Path) -> Result<(), String> {
    let exe = ps_quote(&exe.to_string_lossy());
    let dir = ps_quote(&dir.to_string_lossy());
    powershell(&format!(
        "$s = (New-Object -ComObject WScript.Shell).CreateShortcut({link}); $s.TargetPath = {exe}; \
         $s.WorkingDirectory = {dir}; $s.IconLocation = {exe} + ',0'; $s.Description = 'Workspaces'; $s.Save()"
    ))
}

#[tauri::command]
fn setup_info() -> Info {
    Info {
        mode: if uninstalling() { "uninstall" } else { "install" },
        version: VERSION,
        dir: installed_dir().unwrap_or_else(default_dir).to_string_lossy().into_owned(),
        installed: installed_dir().filter(|d| d.join(APP_EXE).exists()).and(installed_version()),
    }
}

#[tauri::command]
async fn pick_folder(window: Window) -> Option<String> {
    let picked = window.dialog().file().set_parent(&window).set_title("Dónde instalar Workspaces").blocking_pick_folder()?;
    let path = picked.into_path().ok()?;
    // A folder of its own: picking "D:\Apps" installs to "D:\Apps\Workspaces".
    let path = if path.file_name().map(|n| n.eq_ignore_ascii_case("Workspaces")).unwrap_or(false) { path } else { path.join("Workspaces") };
    Some(path.to_string_lossy().into_owned())
}

#[tauri::command]
async fn install(window: Window, dir: String, desktop: bool) -> Result<(), String> {
    let step = |label: &'static str, pct: u32| {
        let _ = window.emit("progress", Progress { label, pct });
    };
    let dir = PathBuf::from(dir);
    let exe = dir.join(APP_EXE);

    step("Cerrando Workspaces", 4);
    close_app(false);

    step("Copiando la app", 8);
    fs::create_dir_all(&dir).map_err(|e| format!("No se pudo crear {}: {e}", dir.display()))?;
    let tmp = dir.join(format!("{APP_EXE}.new"));
    {
        let mut file = fs::File::create(&tmp).map_err(|e| format!("No se pudo escribir en {}: {e}", dir.display()))?;
        let chunks = PAYLOAD.chunks(512 * 1024);
        let total = chunks.len().max(1) as u32;
        for (i, chunk) in chunks.enumerate() {
            file.write_all(chunk).map_err(|e| e.to_string())?;
            step("Copiando la app", 8 + 62 * (i as u32 + 1) / total);
        }
        file.sync_all().map_err(|e| e.to_string())?;
    }
    fs::rename(&tmp, &exe).map_err(|e| format!("Workspaces sigue abierto o bloqueado: {e}"))?;

    // The uninstaller is this same exe: it notices its name.
    let me = std::env::current_exe().map_err(|e| e.to_string())?;
    fs::copy(&me, dir.join("uninstall.exe")).map_err(|e| e.to_string())?;
    step("Copiando la app", 76);

    step("Creando accesos", 80);
    shortcut(START_MENU_LINK, &exe, &dir)?;
    if desktop {
        shortcut(DESKTOP_LINK, &exe, &dir)?;
    } else {
        let _ = powershell(&format!("Remove-Item -LiteralPath ({DESKTOP_LINK}) -ErrorAction SilentlyContinue"));
    }

    step("Registrando en Windows", 92);
    let (key, _) = RegKey::predef(HKEY_CURRENT_USER).create_subkey(UNINSTALL_KEY).map_err(|e| e.to_string())?;
    let quoted = |p: &Path| format!("\"{}\"", p.display());
    let set = |name: &str, value: &str| key.set_value(name, &value.to_string()).map_err(|e| e.to_string());
    set("DisplayName", "Workspaces")?;
    set("DisplayVersion", VERSION)?;
    set("Publisher", "Josbert")?;
    set("DisplayIcon", &quoted(&exe))?;
    set("InstallLocation", &quoted(&dir))?;
    set("UninstallString", &quoted(&dir.join("uninstall.exe")))?;
    set("QuietUninstallString", &format!("{} --uninstall", quoted(&dir.join("uninstall.exe"))))?;
    set("MainBinaryName", APP_EXE)?;
    key.set_value("NoModify", &1u32).map_err(|e| e.to_string())?;
    key.set_value("NoRepair", &1u32).map_err(|e| e.to_string())?;
    key.set_value("EstimatedSize", &((PAYLOAD.len() as u32 + me.metadata().map(|m| m.len() as u32).unwrap_or(0)) / 1024))
        .map_err(|e| e.to_string())?;

    step("Listo", 100);
    Ok(())
}

#[tauri::command]
async fn uninstall(window: Window, leftover: tauri::State<'_, Leftover>) -> Result<(), String> {
    let step = |label: &'static str, pct: u32| {
        let _ = window.emit("progress", Progress { label, pct });
    };
    let dir = installed_dir()
        .or_else(|| std::env::current_exe().ok().and_then(|p| p.parent().map(Path::to_path_buf)))
        .ok_or("No se encontró dónde está instalado")?;

    step("Cerrando Workspaces", 10);
    close_app(true);

    step("Quitando la app", 40);
    for entry in fs::read_dir(&dir).map_err(|e| e.to_string())?.flatten() {
        let path = entry.path();
        if !path.file_name().map(|n| n.eq_ignore_ascii_case("uninstall.exe")).unwrap_or(false) {
            let _ = if path.is_dir() { fs::remove_dir_all(&path) } else { fs::remove_file(&path) };
        }
    }

    step("Quitando accesos", 70);
    let _ = powershell(&format!(
        "Remove-Item -LiteralPath ({START_MENU_LINK}), ({DESKTOP_LINK}) -ErrorAction SilentlyContinue"
    ));

    step("Quitando el registro", 90);
    let _ = RegKey::predef(HKEY_CURRENT_USER).delete_subkey_all(UNINSTALL_KEY);

    *leftover.0.lock().unwrap() = Some(dir);
    step("Listo", 100);
    Ok(())
}

#[tauri::command]
fn launch(dir: String) -> Result<(), String> {
    let dir = PathBuf::from(dir);
    Command::new(dir.join(APP_EXE))
        .current_dir(&dir)
        .creation_flags(DETACHED)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn finish(app: tauri::AppHandle) {
    app.exit(0);
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(Leftover(Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![setup_info, pick_folder, install, uninstall, launch, finish])
        .setup(|app| {
            if let Some(window) = app.get_webview_window("setup") {
                if uninstalling() {
                    let _ = window.set_title("Desinstalar Workspaces");
                }
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building the setup")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                // uninstall.exe can't delete itself while it runs: a hidden cmd waits for it to exit, then removes the folder.
                if let Some(dir) = app.state::<Leftover>().0.lock().unwrap().take() {
                    let _ = Command::new("cmd.exe")
                        .raw_arg(format!("/c ping 127.0.0.1 -n 3 >nul & rmdir /s /q \"{}\"", dir.display()))
                        .creation_flags(NO_WINDOW | DETACHED)
                        .stdin(Stdio::null())
                        .stdout(Stdio::null())
                        .stderr(Stdio::null())
                        .spawn();
                }
            }
        });
}
