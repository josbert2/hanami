// ── Settings ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// The defaults are Shotbase's (docs/referencia-shotbase-detalles.md §2.1). Stored as settings.json in the app's config
// folder; every change is broadcast to the windows as `settings`.
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub freeze_screen: bool,
    pub capture_on_mouse_release: bool,
    pub copy_to_clipboard: bool,
    pub show_quick_access: bool,
    pub pin_after_capture: bool,
    pub open_in_editor: bool,
    pub copy_after_editing: bool,
    pub sounds: bool,
    // none | threeSeconds | fiveSeconds | tenSeconds
    pub quick_access_dismiss: String,
    // never | 1day | 3days | 1week | 1month | forever
    pub history_retention: String,
    pub save_folder: Option<String>,
    // The capture bar remembers its last mode, method and timer: screenshot | record, display | window | area, and
    // 0 | 3 | 5 | 10 seconds.
    pub mode: String,
    pub method: String,
    pub timer: u32,
    pub record_camera: bool,
    pub record_microphone: bool,
    pub record_system_audio: bool,
    // high | standard
    pub recording_quality: String,
    pub recording_fps: u32,
    pub recording_shows_cursor: bool,
    pub start_recording_on_mouse_release: bool,
    pub show_recording_quick_access: bool,
    pub copy_recording_to_clipboard: bool,
    pub ai_enabled: bool,
    pub ai_model: String,
    pub scroll_capture: bool,
    pub scroll_auto: bool,
    pub web_url: String,
    // desktop | tablet | mobile
    pub web_device: String,
    pub web_dark_mode: bool,
    pub web_hides_chat_widgets: bool,
    pub web_hides_cookie_banners: bool,
    pub web_full_page: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            freeze_screen: true,
            capture_on_mouse_release: false,
            copy_to_clipboard: true,
            show_quick_access: true,
            pin_after_capture: false,
            open_in_editor: false,
            copy_after_editing: true,
            sounds: true,
            quick_access_dismiss: "none".into(),
            history_retention: "1week".into(),
            save_folder: None,
            mode: "screenshot".into(),
            method: "area".into(),
            timer: 0,
            record_camera: false,
            record_microphone: true,
            record_system_audio: true,
            recording_quality: "high".into(),
            recording_fps: 30,
            recording_shows_cursor: true,
            start_recording_on_mouse_release: false,
            show_recording_quick_access: true,
            copy_recording_to_clipboard: false,
            ai_enabled: false,
            ai_model: String::new(),
            scroll_capture: false,
            scroll_auto: true,
            web_url: String::new(),
            web_device: "desktop".into(),
            web_dark_mode: false,
            web_hides_chat_widgets: true,
            web_hides_cookie_banners: true,
            web_full_page: true,
        }
    }
}

fn file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|dir| dir.join("settings.json"))
}

pub fn load(app: &AppHandle) -> Settings {
    file(app)
        .and_then(|file| std::fs::read_to_string(file).ok())
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

pub fn save(app: &AppHandle, settings: &Settings) {
    let Some(file) = file(app) else { return };
    if let Some(dir) = file.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    if let Ok(text) = serde_json::to_string_pretty(settings) {
        let _ = std::fs::write(file, text);
    }
    let _ = app.emit("settings", settings);
}

pub fn captures_folder(app: &AppHandle, settings: &Settings) -> PathBuf {
    if let Some(folder) = settings.save_folder.as_ref().filter(|folder| !folder.is_empty()) {
        return PathBuf::from(folder);
    }
    app.path()
        .picture_dir()
        .or_else(|_| app.path().home_dir())
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("Captura")
}

#[tauri::command]
pub fn get_settings(app: AppHandle) -> Settings {
    load(&app)
}

#[tauri::command]
pub fn set_settings(app: AppHandle, settings: Settings) {
    let was_ai_enabled = load(&app).ai_enabled;
    save(&app, &settings);
    if settings.ai_enabled && !was_ai_enabled {
        crate::indexer::queue_all(&app);
    }
}

#[tauri::command]
pub async fn pick_save_folder(app: AppHandle) -> Option<String> {
    use tauri_plugin_dialog::DialogExt;
    let folder = app.dialog().file().blocking_pick_folder()?;
    let path = folder.into_path().ok()?.to_string_lossy().to_string();
    let mut settings = load(&app);
    settings.save_folder = Some(path.clone());
    save(&app, &settings);
    Some(path)
}
