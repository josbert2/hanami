// Workspaces' own installer: one exe with a page of its own (ui/) instead of NSIS' wizard and, zipped at its end, all
// the app needs to run on Windows (the app, Node, the backend, the built UI; Claude's binary is downloaded). It installs
// per user, no admin: to %LOCALAPPDATA%\Workspaces, a Start menu (and optionally desktop) shortcut, and the "Apps"
// entry under the same registry key the old NSIS installer used, so installing over it just updates. Copied as
// uninstall.exe (without the zip) it uninstalls.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use std::io::{Cursor, Read, Seek, SeekFrom, Write};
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

// What gets installed travels zipped at the end of this exe (scripts/build-windows.sh appends it): the app, Node, the
// backend and the built UI, then the zip's length and this mark.
const PAYLOAD_MARK: &[u8; 8] = b"WSPAYLD1";
// Claude's own binary for Windows (~360 MB) is downloaded rather than shipped: the npm package the SDK looks for.
const CLAUDE_PACKAGE: &str = r"backend\node_modules\@anthropic-ai\claude-agent-sdk-win32-x64";
const CLAUDE_TARBALL: &str = "https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk-win32-x64/-/claude-agent-sdk-win32-x64-";
// What an update replaces (the user's data lives in their profile, not here).
const BUNDLE_PARTS: [&str; 3] = ["backend", "app", "runtime"];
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

// Closes Workspaces if it is open, so its exe can be replaced or removed, and the backend it runs on Windows (its
// files get replaced). The servers in WSL keep running (sessions included) and the updated app picks them up;
// uninstalling stops them too, by the pid files the app writes when it starts them.
fn close_app(dir: &Path, stop_servers: bool) {
    let _ = hidden("taskkill.exe", &["/F", "/IM", APP_EXE]);
    let node = ps_quote(&dir.join("runtime").join("node.exe").to_string_lossy());
    let _ = powershell(&format!(
        "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object {{ $_.ExecutablePath -eq {node} }} | ForEach-Object {{ Stop-Process -Id $_.ProcessId -Force }}"
    ));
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

// The zip at the end of this exe, and where the setup itself ends.
fn read_payload() -> Result<(Vec<u8>, u64), String> {
    let me = std::env::current_exe().map_err(|e| e.to_string())?;
    let mut file = fs::File::open(&me).map_err(|e| e.to_string())?;
    let total = file.metadata().map_err(|e| e.to_string())?.len();
    let mut tail = [0u8; 16];
    file.seek(SeekFrom::End(-16)).and_then(|_| file.read_exact(&mut tail)).map_err(|e| e.to_string())?;
    if &tail[8..] != PAYLOAD_MARK {
        return Err("Este instalador no trae la app adentro".into());
    }
    let len = u64::from_le_bytes(tail[..8].try_into().unwrap());
    let start = total.checked_sub(16 + len).ok_or("El instalador está dañado")?;
    let mut payload = vec![0u8; len as usize];
    file.seek(SeekFrom::Start(start)).and_then(|_| file.read_exact(&mut payload)).map_err(|e| e.to_string())?;
    Ok((payload, start))
}

fn read_zip_text(zip: &mut zip::ZipArchive<Cursor<Vec<u8>>>, name: &str) -> Result<String, String> {
    let mut text = String::new();
    zip.by_name(name).map_err(|e| e.to_string())?.read_to_string(&mut text).map_err(|e| e.to_string())?;
    Ok(text)
}

fn package_version(package: &Path) -> Option<String> {
    let json: serde_json::Value = serde_json::from_str(&fs::read_to_string(package.join("package.json")).ok()?).ok()?;
    json.get("version")?.as_str().map(str::to_string)
}

// Downloads Claude's npm package for Windows and unpacks it where the SDK looks for it.
fn download_claude(version: &str, target: &Path, progress: impl Fn(u32)) -> Result<(), String> {
    let response = ureq::get(&format!("{CLAUDE_TARBALL}{version}.tgz"))
        .call()
        .map_err(|e| format!("No se pudo descargar Claude (¿hay internet?): {e}"))?;
    let size: u64 = response.header("content-length").and_then(|v| v.parse().ok()).unwrap_or(0);
    let mut reader = response.into_reader();
    let mut data = Vec::with_capacity(size as usize);
    let mut buffer = vec![0u8; 256 * 1024];
    let mut last = u32::MAX;
    loop {
        let read = reader.read(&mut buffer).map_err(|e| format!("Se cortó la descarga de Claude: {e}"))?;
        if read == 0 {
            break;
        }
        data.extend_from_slice(&buffer[..read]);
        let pct = if size > 0 { (data.len() as u64 * 100 / size) as u32 } else { 50 };
        if pct != last {
            last = pct;
            progress(pct.min(100));
        }
    }
    let _ = fs::remove_dir_all(target);
    fs::create_dir_all(target).map_err(|e| e.to_string())?;
    let mut archive = tar::Archive::new(flate2::read::GzDecoder::new(Cursor::new(data)));
    for entry in archive.entries().map_err(|e| e.to_string())? {
        let mut entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path().map_err(|e| e.to_string())?.into_owned();
        // The package's files come under package/.
        let Ok(relative) = path.strip_prefix("package") else { continue };
        if relative.as_os_str().is_empty() {
            continue;
        }
        let out = target.join(relative);
        if let Some(parent) = out.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        entry.unpack(&out).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn folder_size(dir: &Path) -> u64 {
    fs::read_dir(dir)
        .map(|entries| {
            entries
                .flatten()
                .map(|e| match e.metadata() {
                    Ok(m) if m.is_dir() => folder_size(&e.path()),
                    Ok(m) => m.len(),
                    Err(_) => 0,
                })
                .sum()
        })
        .unwrap_or(0)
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

    step("Cerrando Workspaces", 3);
    close_app(&dir, false);
    fs::create_dir_all(&dir).map_err(|e| format!("No se pudo crear {}: {e}", dir.display()))?;

    step("Preparando", 5);
    let (payload, setup_len) = read_payload()?;
    let mut zip = zip::ZipArchive::new(Cursor::new(payload)).map_err(|e| format!("El instalador está dañado: {e}"))?;

    // Claude's binary stays across updates when it's the same version: it's the slow part.
    let claude = dir.join(CLAUDE_PACKAGE);
    let kept_claude = dir.join(".claude-keep");
    let _ = fs::remove_dir_all(&kept_claude);
    let wanted = read_zip_text(&mut zip, "claude-version.txt")?.trim().to_string();
    let has_claude = package_version(&claude).as_deref() == Some(wanted.as_str()) && claude.join("claude.exe").exists();
    if has_claude {
        fs::rename(&claude, &kept_claude).map_err(|e| e.to_string())?;
    }
    for part in BUNDLE_PARTS {
        let _ = fs::remove_dir_all(dir.join(part));
    }

    let total: u64 = (0..zip.len()).filter_map(|i| zip.by_index(i).ok().map(|f| f.size())).sum::<u64>().max(1);
    let mut done = 0u64;
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i).map_err(|e| e.to_string())?;
        let Some(name) = entry.enclosed_name() else { continue };
        let target = dir.join(name);
        if entry.is_dir() {
            fs::create_dir_all(&target).map_err(|e| e.to_string())?;
            continue;
        }
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let mut out = fs::File::create(&target).map_err(|e| format!("No se pudo escribir {}: {e}", target.display()))?;
        std::io::copy(&mut entry, &mut out).map_err(|e| e.to_string())?;
        done += entry.size();
        step("Copiando la app", 5 + (55 * done / total) as u32);
    }
    let exe = dir.join(APP_EXE);

    if has_claude {
        if let Some(parent) = claude.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        fs::rename(&kept_claude, &claude).map_err(|e| e.to_string())?;
    } else {
        download_claude(&wanted, &claude, |pct| step("Descargando Claude", 60 + pct * 25 / 100))?;
    }

    // The uninstaller is this same exe without the payload: it notices its name.
    let me = std::env::current_exe().map_err(|e| e.to_string())?;
    let mut setup = vec![0u8; setup_len as usize];
    fs::File::open(&me).and_then(|mut f| f.read_exact(&mut setup)).map_err(|e| e.to_string())?;
    fs::write(dir.join("uninstall.exe"), setup).map_err(|e| e.to_string())?;
    step("Copiando la app", 87);

    step("Creando accesos", 90);
    shortcut(START_MENU_LINK, &exe, &dir)?;
    if desktop {
        shortcut(DESKTOP_LINK, &exe, &dir)?;
    } else {
        let _ = powershell(&format!("Remove-Item -LiteralPath ({DESKTOP_LINK}) -ErrorAction SilentlyContinue"));
    }

    step("Registrando en Windows", 96);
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
    key.set_value("EstimatedSize", &(folder_size(&dir) / 1024).min(u32::MAX as u64).try_into().unwrap_or(u32::MAX))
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
    close_app(&dir, true);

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
