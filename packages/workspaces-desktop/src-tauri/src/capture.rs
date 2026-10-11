// ── Capture ──────────────────────────────────────────────────────────────────────────────────────────────────────────
// Windows' own screenshot tool (Win+Shift+S, Win+Impr Pant, Recortes) saves every capture in the Screenshots folder; the
// app watches it and opens each new one in the editor, to draw on, copy and save. The editor is the Linux app's
// (packages/workspaces-linux/src/editor, copied into ui/editor by scripts/build-windows.sh); src/bridge.js gives it
// window.captureEditor, backed by the commands below.
use std::collections::{HashMap, HashSet};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use base64::Engine;
use serde::Serialize;
use tauri::image::Image;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_dialog::DialogExt;

const CREATE_NO_WINDOW: u32 = 0x0800_0000;
// Windows' known folder for screenshots (it moves with OneDrive or by hand).
const SCREENSHOTS_KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders";
const SCREENSHOTS_VALUE: &str = "{B7BEDE81-DF94-4682-A7D8-57A52620B86F}";
const SCREENSHOT_FOLDER_NAMES: [&str; 2] = ["Screenshots", "Capturas de pantalla"];
const SCREENSHOT_EXTENSIONS: [&str; 3] = ["png", "jpg", "jpeg"];
// A capture is opened once its size holds still between two looks.
const POLL_INTERVAL: Duration = Duration::from_millis(700);
// The folder itself (Windows makes it with the first capture) is looked for again this often.
const FOLDER_RETRY_POLLS: u32 = 40;
const EDITOR_SCREEN_SHARE: f64 = 0.86;
const EDITOR_MIN_SIZE: (f64, f64) = (980.0, 420.0);
pub const EDITOR_LABEL_PREFIX: &str = "capture-";

// The capture each editor window opened with, by window label.
#[derive(Default)]
pub struct Editors(Mutex<HashMap<String, PathBuf>>);

static NEXT_EDITOR: AtomicUsize = AtomicUsize::new(1);

fn settings_file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|dir| dir.join("settings.json"))
}

pub fn is_editing_captures(app: &AppHandle) -> bool {
    settings_file(app)
        .and_then(|file| std::fs::read_to_string(file).ok())
        .and_then(|text| serde_json::from_str::<serde_json::Value>(&text).ok())
        .and_then(|settings| settings.get("editCaptures").and_then(|value| value.as_bool()))
        .unwrap_or(true)
}

pub fn set_editing_captures(app: &AppHandle, is_on: bool) {
    let Some(file) = settings_file(app) else { return };
    if let Some(dir) = file.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    let _ = std::fs::write(file, serde_json::json!({ "editCaptures": is_on }).to_string());
}

fn expand_env(value: &str) -> String {
    let mut expanded = value.to_string();
    while let Some(start) = expanded.find('%') {
        let Some(length) = expanded[start + 1..].find('%') else { break };
        let name = &expanded[start + 1..start + 1 + length];
        let Ok(replacement) = std::env::var(name) else { break };
        expanded.replace_range(start..start + length + 2, &replacement);
    }
    expanded
}

fn registry_folder() -> Option<PathBuf> {
    let output = Command::new("reg").args(["query", SCREENSHOTS_KEY, "/v", SCREENSHOTS_VALUE]).creation_flags(CREATE_NO_WINDOW).output().ok()?;
    let text = String::from_utf8_lossy(&output.stdout);
    let line = text.lines().find(|line| line.contains("REG_"))?;
    let value = line.split_once("REG_EXPAND_SZ").or_else(|| line.split_once("REG_SZ"))?.1.trim();
    Some(PathBuf::from(expand_env(value)))
}

// Every folder Windows' screenshot tool may save into, most specific first; only the existing ones count.
fn screenshot_folders() -> Vec<PathBuf> {
    let home = std::env::var("USERPROFILE").map(PathBuf::from).unwrap_or_default();
    let pictures = [home.join("Pictures"), home.join("OneDrive").join("Pictures"), home.join("OneDrive").join("Imágenes")];
    let mut folders: Vec<PathBuf> = registry_folder().into_iter().collect();
    for base in &pictures {
        folders.extend(SCREENSHOT_FOLDER_NAMES.iter().map(|name| base.join(name)));
    }
    let mut seen = HashSet::new();
    folders.into_iter().filter(|folder| folder.is_dir() && seen.insert(folder.clone())).collect()
}

fn is_screenshot(path: &Path) -> bool {
    path.extension().and_then(|extension| extension.to_str()).is_some_and(|extension| SCREENSHOT_EXTENSIONS.contains(&extension.to_lowercase().as_str()))
}

fn screenshots_in(folder: &Path) -> Vec<PathBuf> {
    std::fs::read_dir(folder)
        .map(|entries| entries.filter_map(|entry| entry.ok().map(|entry| entry.path())).filter(|path| is_screenshot(path)).collect())
        .unwrap_or_default()
}

pub fn latest_screenshot() -> Option<PathBuf> {
    screenshot_folders()
        .iter()
        .flat_map(|folder| screenshots_in(folder))
        .max_by_key(|path| std::fs::metadata(path).and_then(|meta| meta.modified()).ok())
}

pub fn open_editor(app: &AppHandle, image_path: PathBuf) {
    // One editor per capture, however many times it is asked for.
    let opened = app.state::<Editors>().0.lock().unwrap().iter().find(|(_, path)| **path == image_path).map(|(label, _)| label.clone());
    if let Some(window) = opened.and_then(|label| app.get_webview_window(&label)) {
        let _ = window.set_focus();
        return;
    }
    let label = format!("{EDITOR_LABEL_PREFIX}{}", NEXT_EDITOR.fetch_add(1, Ordering::Relaxed));
    let (width, height) = app
        .primary_monitor()
        .ok()
        .flatten()
        .map(|monitor| {
            let size = monitor.size().to_logical::<f64>(monitor.scale_factor());
            (size.width * EDITOR_SCREEN_SHARE, size.height * EDITOR_SCREEN_SHARE)
        })
        .unwrap_or((1280.0, 800.0));
    app.state::<Editors>().0.lock().unwrap().insert(label.clone(), image_path);
    let built = WebviewWindowBuilder::new(app, &label, WebviewUrl::App("editor/editor.html".into()))
        .title("Captura · Workspaces")
        .inner_size(width.max(EDITOR_MIN_SIZE.0), height.max(EDITOR_MIN_SIZE.1))
        .min_inner_size(EDITOR_MIN_SIZE.0 * 0.6, EDITOR_MIN_SIZE.1)
        .center()
        .decorations(false)
        .shadow(true)
        .focused(true)
        .initialization_script(include_str!("bridge.js"))
        .on_navigation(|url| url.host_str() == Some("tauri.localhost") || url.scheme() == "tauri")
        .build();
    if built.is_err() {
        app.state::<Editors>().0.lock().unwrap().remove(&label);
    }
}

// Opens every new file in a screenshots folder once it has stopped growing. Files already there, or in a folder seen
// for the first time, never open by themselves ("Editar la última captura" in the tray does that).
pub fn watch_screenshots(app: AppHandle) {
    thread::spawn(move || {
        let mut folders = screenshot_folders();
        let mut seen: HashSet<PathBuf> = folders.iter().flat_map(|folder| screenshots_in(folder)).collect();
        let mut growing: HashMap<PathBuf, u64> = HashMap::new();
        let mut polls = 0u32;
        loop {
            thread::sleep(POLL_INTERVAL);
            polls += 1;
            if polls % FOLDER_RETRY_POLLS == 0 {
                let new_folders: Vec<PathBuf> = screenshot_folders().into_iter().filter(|folder| !folders.contains(folder)).collect();
                for folder in new_folders {
                    seen.extend(screenshots_in(&folder));
                    folders.push(folder);
                }
            }
            for file in folders.iter().flat_map(|folder| screenshots_in(folder)) {
                if seen.contains(&file) {
                    continue;
                }
                let size = std::fs::metadata(&file).map(|meta| meta.len()).unwrap_or(0);
                if size == 0 || growing.get(&file) != Some(&size) {
                    growing.insert(file, size);
                    continue;
                }
                growing.remove(&file);
                seen.insert(file.clone());
                if is_editing_captures(&app) {
                    open_editor(&app, file);
                }
            }
        }
    });
}

fn png_from_data_url(data_url: &str) -> Option<Vec<u8>> {
    let (_, encoded) = data_url.split_once("base64,")?;
    base64::engine::general_purpose::STANDARD.decode(encoded).ok()
}

#[derive(Serialize)]
pub struct CaptureResult {
    ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    path: Option<String>,
}

const FAILED: CaptureResult = CaptureResult { ok: false, path: None };

#[tauri::command]
pub fn capture_image(app: AppHandle, window: WebviewWindow) -> String {
    let Some(path) = app.state::<Editors>().0.lock().unwrap().get(window.label()).cloned() else { return String::new() };
    let Ok(bytes) = std::fs::read(&path) else { return String::new() };
    let mime = if path.extension().is_some_and(|extension| extension.eq_ignore_ascii_case("png")) { "image/png" } else { "image/jpeg" };
    format!("data:{mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(bytes))
}

#[tauri::command]
pub fn capture_copy(app: AppHandle, data_url: String) -> CaptureResult {
    let Some(bytes) = png_from_data_url(&data_url) else { return FAILED };
    let Ok(image) = Image::from_bytes(&bytes) else { return FAILED };
    match app.clipboard().write_image(&image) {
        Ok(()) => CaptureResult { ok: true, path: None },
        Err(_) => FAILED,
    }
}

// Async so the save dialog doesn't block the main thread while it waits.
#[tauri::command]
pub async fn capture_save(app: AppHandle, window: WebviewWindow, data_url: String) -> CaptureResult {
    let Some(bytes) = png_from_data_url(&data_url) else { return FAILED };
    let folder = app.path().picture_dir().map(|pictures| pictures.join("Capturas")).unwrap_or_default();
    let _ = std::fs::create_dir_all(&folder);
    let stamp = chrono_like_stamp();
    let picked = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_directory(&folder)
        .set_file_name(format!("Captura {stamp}.png"))
        .add_filter("PNG", &["png"])
        .blocking_save_file();
    let Some(path) = picked.and_then(|picked| picked.into_path().ok()) else { return FAILED };
    match std::fs::write(&path, bytes) {
        Ok(()) => CaptureResult { ok: true, path: Some(path.display().to_string()) },
        Err(_) => FAILED,
    }
}

#[tauri::command]
pub fn capture_close(app: AppHandle, window: WebviewWindow) {
    app.state::<Editors>().0.lock().unwrap().remove(window.label());
    let _ = window.destroy();
}

// "2026-10-10 21.48.03" in local time, without a date crate: Windows' own clock, through PowerShell, only on save.
fn chrono_like_stamp() -> String {
    Command::new("powershell.exe")
        .args(["-NoProfile", "-Command", "Get-Date -Format 'yyyy-MM-dd HH.mm.ss'"])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .ok()
        .map(|output| String::from_utf8_lossy(&output.stdout).trim().to_string())
        .filter(|stamp| !stamp.is_empty())
        .unwrap_or_else(|| "nueva".into())
}
