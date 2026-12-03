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
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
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
// The capture cards: same size as Captura's, inside a window padded by QUICK_PADDING on every side (quick.css).
const QUICK_LABEL: &str = "quick";
const QUICK_CARD_HEIGHT: f64 = 156.0;
const QUICK_PADDING: f64 = 12.0;
// A bit longer than the card's leave animation (quick.js LEAVE_MS).
const QUICK_HIDE_AFTER_DISMISS: Duration = Duration::from_millis(600);
const QUICK_WINDOW_WIDTH: f64 = 248.0 + QUICK_PADDING * 2.0;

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

// ── Capture cards ────────────────────────────────────────────────────────────────────────────────────────────────────
// Like Captura's quick access: each new capture shows up as a small card in the bottom-left corner, with Copiar /
// Guardar / Editar; the editor only opens when asked. The cards are the Linux app's (packages/workspaces-linux/src/quick,
// copied into ui/quick by scripts/build-windows.sh) in one transparent window sized to the stack. New captures wait in
// `pending` until the page takes them (on load, and on every "quick-wake").
#[derive(Default)]
pub struct QuickCards {
    paths: Mutex<HashMap<String, PathBuf>>,
    pending: Mutex<Vec<String>>,
}

static NEXT_CARD: AtomicUsize = AtomicUsize::new(1);

#[derive(Serialize)]
pub struct QuickCapture {
    id: String,
    thumbnail: String,
}

fn data_url_of(path: &Path) -> Option<String> {
    let bytes = std::fs::read(path).ok()?;
    let mime = if path.extension().is_some_and(|extension| extension.eq_ignore_ascii_case("png")) { "image/png" } else { "image/jpeg" };
    Some(format!("data:{mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(bytes)))
}

pub fn show_quick_card(app: &AppHandle, image_path: PathBuf) {
    let id = NEXT_CARD.fetch_add(1, Ordering::Relaxed).to_string();
    let cards = app.state::<QuickCards>();
    cards.paths.lock().unwrap().insert(id.clone(), image_path);
    cards.pending.lock().unwrap().push(id);
    if let Some(window) = app.get_webview_window(QUICK_LABEL) {
        let _ = window.emit("quick-wake", ());
        return;
    }
    let _ = WebviewWindowBuilder::new(app, QUICK_LABEL, WebviewUrl::App("quick/quick.html".into()))
        .title("Capturas · Workspaces")
        .inner_size(QUICK_WINDOW_WIDTH, QUICK_CARD_HEIGHT + QUICK_PADDING * 2.0)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .initialization_script(include_str!("bridge.js"))
        .on_navigation(|url| url.host_str() == Some("tauri.localhost") || url.scheme() == "tauri")
        .build();
}

fn quick_path(app: &AppHandle, id: &str) -> Option<PathBuf> {
    app.state::<QuickCards>().paths.lock().unwrap().get(id).cloned()
}

#[tauri::command]
pub fn quick_take(app: AppHandle) -> Vec<QuickCapture> {
    let ids: Vec<String> = app.state::<QuickCards>().pending.lock().unwrap().drain(..).collect();
    ids.into_iter()
        .filter_map(|id| {
            let thumbnail = data_url_of(&quick_path(&app, &id)?)?;
            Some(QuickCapture { id, thumbnail })
        })
        .collect()
}

// The stack's height comes from the cards; the window hugs the bottom-left corner of the primary screen's work area
// (above the taskbar). 0 hides it.
#[tauri::command]
pub fn quick_layout(app: AppHandle, window: WebviewWindow, height: f64) {
    if height <= 0.0 {
        hide_quick(&window);
        return;
    }
    let Some(monitor) = app.primary_monitor().ok().flatten() else { return };
    let scale = monitor.scale_factor();
    let area = monitor.work_area();
    let (left, top) = (area.position.x as f64 / scale, area.position.y as f64 / scale);
    let area_height = area.size.height as f64 / scale;
    let height = height.ceil().min(area_height);
    let _ = window.set_size(tauri::LogicalSize::new(QUICK_WINDOW_WIDTH, height));
    let _ = window.set_position(tauri::LogicalPosition::new(left, top + area_height - height));
    if !window.is_visible().unwrap_or(false) {
        show_without_focus(&window);
    }
}

// The card appears over whatever you're doing without taking the keyboard: show() activates the window on Windows,
// so it's shown with SW_SHOWNOACTIVATE and marked WS_EX_NOACTIVATE (clicking Copiar or Guardar doesn't steal focus
// either). Topmost is set again because a no-activate show doesn't raise it.
#[cfg(windows)]
fn show_without_focus(window: &WebviewWindow) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos, ShowWindow, GWL_EXSTYLE, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SW_SHOWNOACTIVATE, WS_EX_NOACTIVATE};
    let Ok(hwnd) = window.hwnd() else {
        let _ = window.show();
        return;
    };
    let hwnd = hwnd.0 as _;
    unsafe {
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, GetWindowLongPtrW(hwnd, GWL_EXSTYLE) | WS_EX_NOACTIVATE as isize);
        ShowWindow(hwnd, SW_SHOWNOACTIVATE);
        SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE);
    }
}

#[cfg(not(windows))]
fn show_without_focus(window: &WebviewWindow) {
    let _ = window.show();
}

// Hidden the same way it was shown. Tauri never saw the raw ShowWindow above, still thinks the window is hidden and
// skips its own hide(): the empty, transparent, topmost window stayed in the corner swallowing every click there.
#[cfg(windows)]
fn hide_quick(window: &WebviewWindow) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{ShowWindowAsync, SW_HIDE};
    match window.hwnd() {
        Ok(hwnd) => unsafe {
            ShowWindowAsync(hwnd.0 as _, SW_HIDE);
        },
        Err(_) => {
            let _ = window.hide();
        }
    }
}

#[cfg(not(windows))]
fn hide_quick(window: &WebviewWindow) {
    let _ = window.hide();
}

#[tauri::command]
pub fn quick_copy(app: AppHandle, id: String) -> CaptureResult {
    let Some(bytes) = quick_path(&app, &id).and_then(|path| std::fs::read(path).ok()) else { return FAILED };
    let Ok(image) = Image::from_bytes(&bytes) else { return FAILED };
    match app.clipboard().write_image(&image) {
        Ok(()) => CaptureResult { ok: true, path: None },
        Err(_) => FAILED,
    }
}

#[tauri::command]
pub async fn quick_save(app: AppHandle, id: String) -> CaptureResult {
    let Some(bytes) = quick_path(&app, &id).and_then(|path| std::fs::read(path).ok()) else { return FAILED };
    let Some(path) = ask_capture_path(&app, None) else { return FAILED };
    match std::fs::write(&path, bytes) {
        Ok(()) => CaptureResult { ok: true, path: Some(path.display().to_string()) },
        Err(_) => FAILED,
    }
}

// Async on purpose: on Windows, building a window inside a synchronous command deadlocks WebView2 (the editor opened
// blank, frozen and impossible to close). Async commands run off the main thread, so the window gets built.
#[tauri::command]
pub async fn quick_edit(app: AppHandle, id: String) {
    if let Some(path) = quick_path(&app, &id) {
        open_editor(&app, path);
    }
}

#[tauri::command]
pub fn quick_dismiss(app: AppHandle, id: String) {
    let cards = app.state::<QuickCards>();
    cards.paths.lock().unwrap().remove(&id);
    // The last card gone: hide the window from here too. It is transparent, topmost and sits over the bottom-left
    // corner, so if the page's quick_layout(0) never arrives it would swallow every click there.
    if cards.paths.lock().unwrap().is_empty() {
        let app = app.clone();
        thread::spawn(move || {
            thread::sleep(QUICK_HIDE_AFTER_DISMISS);
            let cards = app.state::<QuickCards>();
            let is_empty = cards.paths.lock().unwrap().is_empty() && cards.pending.lock().unwrap().is_empty();
            if let (true, Some(window)) = (is_empty, app.get_webview_window(QUICK_LABEL)) {
                hide_quick(&window);
            }
        });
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
                    show_quick_card(&app, file);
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

// Where to save a PNG: Pictures\Capturas with the date as the name, unless changed in the dialog (None if cancelled).
fn ask_capture_path(app: &AppHandle, parent: Option<&WebviewWindow>) -> Option<PathBuf> {
    let folder = app.path().picture_dir().map(|pictures| pictures.join("Capturas")).unwrap_or_default();
    let _ = std::fs::create_dir_all(&folder);
    let mut dialog = app.dialog().file().set_directory(&folder).set_file_name(format!("Captura {}.png", chrono_like_stamp())).add_filter("PNG", &["png"]);
    if let Some(parent) = parent {
        dialog = dialog.set_parent(parent);
    }
    dialog.blocking_save_file().and_then(|picked| picked.into_path().ok())
}

// Async so the save dialog doesn't block the main thread while it waits.
#[tauri::command]
pub async fn capture_save(app: AppHandle, window: WebviewWindow, data_url: String) -> CaptureResult {
    let Some(bytes) = png_from_data_url(&data_url) else { return FAILED };
    let Some(path) = ask_capture_path(&app, Some(&window)) else { return FAILED };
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
