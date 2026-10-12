// ── Library ──────────────────────────────────────────────────────────────────────────────────────────────────────────
// Every capture is a file in the captures folder (Pictures\Captura by default) plus a record in history.json, in the
// app's data folder; folders.json holds Base's folders. `in_tray` is what the Capture Tray lists: removing a capture
// from the tray keeps its file, and Base still shows it.
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;

use chrono::Local;
use image::RgbaImage;
use serde::{Deserialize, Serialize};
use tauri::image::Image;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_clipboard_manager::ClipboardExt;

use crate::settings;

const DAY_MS: i64 = 24 * 60 * 60 * 1000;

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct CaptureRecord {
    pub id: String,
    pub path: String,
    // screenshot (recordings and web captures come in later phases)
    pub kind: String,
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub created_at: i64,
    pub in_tray: bool,
    // Bumped on every save from the editor, so pages showing the capture load its new pixels.
    #[serde(default)]
    pub version: u32,
    #[serde(default)]
    pub duration_ms: u64,
    // For recordings, the folder with their separate tracks (screen segments, cursor, audio).
    #[serde(default)]
    pub source_folder: Option<String>,
    pub folder_id: Option<String>,
    pub tags: Vec<String>,
    pub notes: String,
    // None until the indexer has read the capture's text; Some("") when it has none.
    pub ocr_text: Option<String>,
    pub ai_title: Option<String>,
    pub ai_summary: Option<String>,
    pub ai_tags: Vec<String>,
    // For web captures, the page they came from.
    pub page_url: Option<String>,
    // Shared on Captura Cloud: the link, and which version of the file it shows (an edit makes it outdated).
    pub share_slug: Option<String>,
    pub share_url: Option<String>,
    pub shared_version: Option<u32>,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Folder {
    pub id: String,
    pub name: String,
    pub color: String,
}

#[derive(Default)]
pub struct Folders(Mutex<Vec<Folder>>);

#[derive(Default)]
pub struct Library(Mutex<Vec<CaptureRecord>>);

static NEXT_ID: AtomicU64 = AtomicU64::new(0);

fn history_file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|dir| dir.join("history.json"))
}

fn folders_file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|dir| dir.join("folders.json"))
}

fn retention_ms(retention: &str) -> Option<i64> {
    match retention {
        "never" => Some(0),
        "1day" => Some(DAY_MS),
        "3days" => Some(3 * DAY_MS),
        "1week" => Some(7 * DAY_MS),
        "1month" => Some(30 * DAY_MS),
        _ => None,
    }
}

fn persist(app: &AppHandle, records: &[CaptureRecord]) {
    let Some(file) = history_file(app) else { return };
    if let Some(dir) = file.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    if let Ok(text) = serde_json::to_string(records) {
        let _ = std::fs::write(file, text);
    }
}

fn changed(app: &AppHandle, records: &[CaptureRecord]) {
    persist(app, records);
    let _ = app.emit("library", ());
}

// Loads the history, forgets captures whose file is gone, and takes out of the tray the ones older than the retention.
pub fn load(app: &AppHandle) {
    let mut records: Vec<CaptureRecord> = history_file(app)
        .and_then(|file| std::fs::read_to_string(file).ok())
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default();
    records.retain(|record| Path::new(&record.path).exists());
    if let Some(limit) = retention_ms(&settings::load(app).history_retention) {
        let now = Local::now().timestamp_millis();
        for record in records.iter_mut() {
            if now - record.created_at > limit {
                record.in_tray = false;
            }
        }
    }
    persist(app, &records);
    *app.state::<Library>().0.lock().unwrap() = records;
    let folders: Vec<Folder> = folders_file(app)
        .and_then(|file| std::fs::read_to_string(file).ok())
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default();
    *app.state::<Folders>().0.lock().unwrap() = folders;
}

pub fn all(app: &AppHandle) -> Vec<CaptureRecord> {
    app.state::<Library>().0.lock().unwrap().clone()
}

pub fn get(app: &AppHandle, id: &str) -> Option<CaptureRecord> {
    let library = app.state::<Library>();
    let records = library.0.lock().unwrap();
    records.iter().find(|record| record.id == id).cloned()
}

pub fn latest(app: &AppHandle) -> Option<CaptureRecord> {
    let library = app.state::<Library>();
    let records = library.0.lock().unwrap();
    records.last().cloned()
}

pub fn unique_file(folder: &Path, prefix: &str, extension: &str) -> PathBuf {
    let stamp = Local::now().format("%Y-%m-%d a las %H.%M.%S");
    let mut path = folder.join(format!("{prefix} {stamp}.{extension}"));
    let mut copy = 2;
    while path.exists() {
        path = folder.join(format!("{prefix} {stamp} ({copy}).{extension}"));
        copy += 1;
    }
    path
}

fn insert(app: &AppHandle, path: &Path, kind: &str, size: (u32, u32), duration_ms: u64, source_folder: Option<String>) -> CaptureRecord {
    let created_at = Local::now().timestamp_millis();
    let record = CaptureRecord {
        id: format!("{created_at}-{}", NEXT_ID.fetch_add(1, Ordering::Relaxed)),
        name: path.file_stem().map(|stem| stem.to_string_lossy().to_string()).unwrap_or_default(),
        path: path.to_string_lossy().to_string(),
        kind: kind.into(),
        width: size.0,
        height: size.1,
        created_at,
        in_tray: retention_ms(&settings::load(app).history_retention) != Some(0),
        version: 0,
        duration_ms,
        source_folder,
        ..Default::default()
    };
    let library = app.state::<Library>();
    let mut records = library.0.lock().unwrap();
    records.push(record.clone());
    changed(app, &records);
    record
}

pub fn add(app: &AppHandle, image: &RgbaImage, kind: &str) -> Result<CaptureRecord, String> {
    let folder = settings::captures_folder(app, &settings::load(app));
    std::fs::create_dir_all(&folder).map_err(|error| error.to_string())?;
    let path = unique_file(&folder, "Captura", "png");
    image.save(&path).map_err(|error| error.to_string())?;
    Ok(insert(app, &path, kind, (image.width(), image.height()), 0, None))
}

pub fn add_file(app: &AppHandle, path: &Path, kind: &str, width: u32, height: u32, duration_ms: u64, source_folder: String) -> Result<CaptureRecord, String> {
    if !path.exists() {
        return Err("No se encontró el archivo".into());
    }
    Ok(insert(app, path, kind, (width, height), duration_ms, Some(source_folder)))
}

// Images go on the clipboard as pixels; recordings as a file, ready to paste into a chat or a folder.
pub fn copy_record(app: &AppHandle, record: &CaptureRecord) -> Result<(), String> {
    if record.kind == "recording" {
        return crate::file_clipboard::copy_file(Path::new(&record.path));
    }
    copy_image(app, &read_image(record)?)
}

pub fn copy_image(app: &AppHandle, image: &RgbaImage) -> Result<(), String> {
    let image = Image::new_owned(image.as_raw().clone(), image.width(), image.height());
    app.clipboard().write_image(&image).map_err(|error| error.to_string())
}

// The editor is non-destructive: the first time a capture is opened its pixels are kept in originals/, and its edits
// (the editor's document) in edits/. Saving renders over the capture's own file.
pub fn original_file(app: &AppHandle, record: &CaptureRecord) -> Option<PathBuf> {
    let extension = Path::new(&record.path).extension()?.to_string_lossy().to_string();
    app.path().app_data_dir().ok().map(|dir| dir.join("originals").join(format!("{}.{extension}", record.id)))
}

pub fn edits_file(app: &AppHandle, id: &str) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|dir| dir.join("edits").join(format!("{id}.json")))
}

pub fn update(app: &AppHandle, id: &str, apply: impl FnOnce(&mut CaptureRecord)) -> Option<CaptureRecord> {
    let library = app.state::<Library>();
    let mut records = library.0.lock().unwrap();
    let record = records.iter_mut().find(|record| record.id == id)?;
    apply(record);
    let record = record.clone();
    changed(app, &records);
    Some(record)
}

fn read_image(record: &CaptureRecord) -> Result<RgbaImage, String> {
    image::open(&record.path).map(|image| image.to_rgba8()).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn capture_get(app: AppHandle, id: String) -> Option<CaptureRecord> {
    get(&app, &id)
}

#[tauri::command]
pub fn list_tray(app: AppHandle) -> Vec<CaptureRecord> {
    let library = app.state::<Library>();
    let records = library.0.lock().unwrap();
    records.iter().rev().filter(|record| record.in_tray).cloned().collect()
}

#[tauri::command]
pub async fn capture_copy(app: AppHandle, id: String) -> Result<(), String> {
    let record = get(&app, &id).ok_or("No existe esa captura")?;
    copy_record(&app, &record)
}

#[tauri::command]
pub async fn capture_save_as(app: AppHandle, id: String) -> Result<bool, String> {
    use tauri_plugin_dialog::DialogExt;
    let record = get(&app, &id).ok_or("No existe esa captura")?;
    let extension = Path::new(&record.path).extension().map(|extension| extension.to_string_lossy().to_string()).unwrap_or_else(|| "png".into());
    let Some(target) = app
        .dialog()
        .file()
        .set_file_name(format!("{}.{extension}", record.name))
        .add_filter(extension.to_uppercase(), &[extension.as_str()])
        .blocking_save_file()
    else {
        return Ok(false);
    };
    let target = target.into_path().map_err(|error| error.to_string())?;
    std::fs::copy(&record.path, target).map_err(|error| error.to_string())?;
    Ok(true)
}

#[tauri::command]
pub fn capture_open(app: AppHandle, id: String) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    let record = get(&app, &id).ok_or("No existe esa captura")?;
    app.opener().open_path(record.path, None::<&str>).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn open_page(app: AppHandle, url: String) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    if !(url.starts_with("https://") || url.starts_with("http://")) {
        return Err("Solo se abren páginas web".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn capture_reveal(app: AppHandle, id: String) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    let record = get(&app, &id).ok_or("No existe esa captura")?;
    app.opener().reveal_item_in_dir(record.path).map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn capture_delete(app: AppHandle, id: String) {
    let library = app.state::<Library>();
    let mut records = library.0.lock().unwrap();
    if let Some(index) = records.iter().position(|record| record.id == id) {
        let record = records.remove(index);
        let _ = std::fs::remove_file(&record.path);
        if let Some(source_folder) = &record.source_folder {
            let _ = std::fs::remove_dir_all(source_folder);
        }
        crate::surfaces::close_editor(&app, &id);
        if let (Some(original), Some(edits)) = (original_file(&app, &record), edits_file(&app, &id)) {
            let _ = std::fs::remove_file(original);
            let _ = std::fs::remove_file(edits);
        }
        changed(&app, &records);
    }
}

#[tauri::command]
pub fn capture_set_in_tray(app: AppHandle, id: String, in_tray: bool) {
    let library = app.state::<Library>();
    let mut records = library.0.lock().unwrap();
    if let Some(record) = records.iter_mut().find(|record| record.id == id) {
        record.in_tray = in_tray;
        changed(&app, &records);
    }
}

#[tauri::command]
pub fn clear_tray(app: AppHandle) {
    let library = app.state::<Library>();
    let mut records = library.0.lock().unwrap();
    for record in records.iter_mut() {
        record.in_tray = false;
    }
    changed(&app, &records);
}

// ── Base ──

#[tauri::command]
pub fn list_library(app: AppHandle) -> Vec<CaptureRecord> {
    let mut records = all(&app);
    records.reverse();
    records
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CaptureChanges {
    notes: Option<String>,
    tags: Option<Vec<String>>,
}

#[tauri::command]
pub fn capture_update(app: AppHandle, id: String, changes: CaptureChanges) -> Option<CaptureRecord> {
    update(&app, &id, |record| {
        if let Some(notes) = changes.notes {
            record.notes = notes;
        }
        if let Some(tags) = changes.tags {
            record.tags = tags;
        }
    })
}

#[tauri::command]
pub fn capture_move(app: AppHandle, ids: Vec<String>, folder_id: Option<String>) {
    let library = app.state::<Library>();
    let mut records = library.0.lock().unwrap();
    for record in records.iter_mut().filter(|record| ids.contains(&record.id)) {
        record.folder_id = folder_id.clone();
    }
    changed(&app, &records);
}

// Renames the file on disk too, keeping its folder and extension.
#[tauri::command]
pub fn capture_rename(app: AppHandle, id: String, name: String) -> Result<CaptureRecord, String> {
    let clean_name: String = name.trim().chars().filter(|character| !r#"<>:"/\|?*"#.contains(*character)).collect();
    if clean_name.is_empty() {
        return Err("El nombre no puede quedar vacío".into());
    }
    let record = get(&app, &id).ok_or("No existe esa captura")?;
    let current = Path::new(&record.path);
    let extension = current.extension().map(|extension| extension.to_string_lossy().to_string()).unwrap_or_default();
    let target = current.with_file_name(format!("{clean_name}.{extension}"));
    if target != current {
        if target.exists() {
            return Err("Ya hay un archivo con ese nombre".into());
        }
        std::fs::rename(current, &target).map_err(|error| error.to_string())?;
    }
    update(&app, &id, |record| {
        record.name = clean_name;
        record.path = target.to_string_lossy().to_string();
    })
    .ok_or_else(|| "No existe esa captura".into())
}

fn persist_folders(app: &AppHandle, folders: &[Folder]) {
    if let (Some(file), Ok(text)) = (folders_file(app), serde_json::to_string(folders)) {
        let _ = std::fs::write(file, text);
    }
    let _ = app.emit("library", ());
}

#[tauri::command]
pub fn list_folders(app: AppHandle) -> Vec<Folder> {
    app.state::<Folders>().0.lock().unwrap().clone()
}

#[tauri::command]
pub fn folder_save(app: AppHandle, folder: Folder) {
    let state = app.state::<Folders>();
    let mut folders = state.0.lock().unwrap();
    match folders.iter_mut().find(|existing| existing.id == folder.id) {
        Some(existing) => *existing = folder,
        None => folders.push(folder),
    }
    persist_folders(&app, &folders);
}

#[tauri::command]
pub fn folder_delete(app: AppHandle, id: String) {
    {
        let state = app.state::<Folders>();
        let mut folders = state.0.lock().unwrap();
        folders.retain(|folder| folder.id != id);
        persist_folders(&app, &folders);
    }
    let library = app.state::<Library>();
    let mut records = library.0.lock().unwrap();
    for record in records.iter_mut().filter(|record| record.folder_id.as_deref() == Some(id.as_str())) {
        record.folder_id = None;
    }
    changed(&app, &records);
}
