// ── Editor ───────────────────────────────────────────────────────────────────────────────────────────────────────────
// The editor page renders the final image itself (canvas) and hands its bytes over raw, with the capture's id in a
// header: no base64 round trip for a 4K PNG.
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use tauri::ipc::{InvokeBody, Request};
use tauri::AppHandle;

use crate::library::{self, CaptureRecord};
use crate::{settings, surfaces};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EditorPayload {
    record: CaptureRecord,
    document: Option<serde_json::Value>,
    // For recordings: the cursor track and metadata the Motion editor builds its zooms from.
    cursor_events: Option<serde_json::Value>,
}

fn raw_body<'request>(request: &'request Request<'_>) -> Result<&'request [u8], String> {
    match request.body() {
        InvokeBody::Raw(bytes) => Ok(bytes),
        InvokeBody::Json(_) => Err("Se esperaban los bytes de la imagen".into()),
    }
}

fn header(request: &Request<'_>, name: &str) -> Result<String, String> {
    request
        .headers()
        .get(name)
        .and_then(|value| value.to_str().ok())
        .map(str::to_string)
        .ok_or_else(|| format!("Falta el encabezado {name}"))
}

fn record_for(app: &AppHandle, request: &Request<'_>) -> Result<CaptureRecord, String> {
    let id = header(request, "capture-id")?;
    library::get(app, &id).ok_or_else(|| "Esa captura ya no existe".into())
}

fn edits_path(app: &AppHandle, id: &str) -> Result<std::path::PathBuf, String> {
    library::edits_file(app, id).ok_or_else(|| "No se encontró la carpeta de datos".into())
}

#[tauri::command]
pub async fn open_editor(app: AppHandle, id: String) -> Result<(), String> {
    let record = library::get(&app, &id).ok_or("Esa captura ya no existe")?;
    open_in_editor(&app, &record);
    Ok(())
}

pub fn open_in_editor(app: &AppHandle, record: &CaptureRecord) {
    surfaces::open_editor(app, record);
}

#[tauri::command]
pub fn editor_load(app: AppHandle, id: String) -> Result<EditorPayload, String> {
    let record = library::get(&app, &id).ok_or("Esa captura ya no existe")?;
    let original = library::original_file(&app, &record).ok_or("No se encontró la carpeta de datos")?;
    if !original.exists() {
        if let Some(folder) = original.parent() {
            std::fs::create_dir_all(folder).map_err(|error| error.to_string())?;
        }
        std::fs::copy(&record.path, &original).map_err(|error| error.to_string())?;
    }
    let document = std::fs::read_to_string(edits_path(&app, &id)?).ok().and_then(|text| serde_json::from_str(&text).ok());
    let cursor_events = record
        .source_folder
        .as_ref()
        .and_then(|folder| std::fs::read_to_string(Path::new(folder).join("cursor.json")).ok())
        .and_then(|text| serde_json::from_str(&text).ok());
    Ok(EditorPayload { record, document, cursor_events })
}

#[tauri::command]
pub fn editor_save_document(app: AppHandle, id: String, document: serde_json::Value) -> Result<(), String> {
    let path = edits_path(&app, &id)?;
    if let Some(folder) = path.parent() {
        std::fs::create_dir_all(folder).map_err(|error| error.to_string())?;
    }
    std::fs::write(path, document.to_string()).map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn editor_save(app: AppHandle, request: Request<'_>) -> Result<CaptureRecord, String> {
    let record = record_for(&app, &request)?;
    let bytes = raw_body(&request)?;
    let width = header(&request, "image-width")?.parse().map_err(|_| "Ancho inválido")?;
    let height = header(&request, "image-height")?.parse().map_err(|_| "Alto inválido")?;
    std::fs::write(&record.path, bytes).map_err(|error| error.to_string())?;
    if settings::load(&app).copy_after_editing {
        copy_png(&app, bytes)?;
    }
    let updated = library::update(&app, &record.id, |record| {
        record.width = width;
        record.height = height;
        record.version += 1;
    })
    .ok_or("Esa captura ya no existe")?;
    crate::indexer::reindex(&app, &updated.id);
    Ok(updated)
}

fn copy_png(app: &AppHandle, bytes: &[u8]) -> Result<(), String> {
    let image = image::load_from_memory(bytes).map_err(|error| error.to_string())?.to_rgba8();
    library::copy_image(app, &image)
}

#[tauri::command]
pub async fn editor_copy(app: AppHandle, request: Request<'_>) -> Result<(), String> {
    copy_png(&app, raw_body(&request)?)
}

#[tauri::command]
pub async fn editor_export(app: AppHandle, request: Request<'_>) -> Result<bool, String> {
    use tauri_plugin_dialog::DialogExt;
    let record = record_for(&app, &request)?;
    let extension = header(&request, "file-extension")?;
    let (filter_name, extensions): (&str, &[&str]) = match extension.as_str() {
        "jpg" => ("JPEG", &["jpg", "jpeg"]),
        "gif" => ("GIF", &["gif"]),
        _ => ("PNG", &["png"]),
    };
    let Some(target) = app
        .dialog()
        .file()
        .set_file_name(format!("{}.{extension}", record.name))
        .add_filter(filter_name, extensions)
        .blocking_save_file()
    else {
        return Ok(false);
    };
    let target = target.into_path().map_err(|error| error.to_string())?;
    std::fs::write(target, raw_body(&request)?).map_err(|error| error.to_string())?;
    Ok(true)
}

// ── Motion export ──
// The page encodes the edited video (no audio) and stages it here; finishing lays the recording's own audio tracks
// under it, cut and shifted to follow the timeline, and writes the result over the capture or wherever the user picks.

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioClip {
    source_start_ms: u64,
    source_end_ms: u64,
    output_start_ms: u64,
}

#[tauri::command]
pub async fn motion_stage_video(app: AppHandle, request: Request<'_>) -> Result<String, String> {
    use tauri::Manager;
    let record = record_for(&app, &request)?;
    let folder = app.path().app_data_dir().map_err(|error| error.to_string())?.join("staging");
    std::fs::create_dir_all(&folder).map_err(|error| error.to_string())?;
    let path = folder.join(format!("{}-{}.mp4", record.id, chrono::Local::now().timestamp_millis()));
    std::fs::write(&path, raw_body(&request)?).map_err(|error| error.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

fn recording_audio_tracks(record: &CaptureRecord) -> Vec<PathBuf> {
    let Some(folder) = &record.source_folder else { return Vec::new() };
    ["microphone.wav", "system.wav"].iter().map(|file| Path::new(folder).join(file)).filter(|path| path.exists()).collect()
}

#[tauri::command]
pub async fn motion_finish(
    app: AppHandle,
    id: String,
    staged_path: String,
    audio_clips: Vec<AudioClip>,
    should_replace: bool,
    width: u32,
    height: u32,
    duration_ms: u64,
) -> Result<Option<CaptureRecord>, String> {
    use tauri_plugin_dialog::DialogExt;
    let record = library::get(&app, &id).ok_or("Esa captura ya no existe")?;
    let staged = PathBuf::from(&staged_path);
    let target = if should_replace {
        staged.with_extension("final.mp4")
    } else {
        let Some(target) = app
            .dialog()
            .file()
            .set_file_name(format!("{}.mp4", record.name))
            .add_filter("MP4", &["mp4"])
            .blocking_save_file()
        else {
            let _ = std::fs::remove_file(&staged);
            return Ok(None);
        };
        target.into_path().map_err(|error| error.to_string())?
    };
    let clips: Vec<(u64, u64, u64)> = audio_clips.iter().map(|clip| (clip.source_start_ms, clip.source_end_ms, clip.output_start_ms)).collect();
    let audio_tracks = recording_audio_tracks(&record);
    let result = if audio_tracks.is_empty() || clips.is_empty() {
        std::fs::copy(&staged, &target).map(|_| ()).map_err(|error| error.to_string())
    } else {
        let tracks: Vec<&Path> = audio_tracks.iter().map(PathBuf::as_path).collect();
        crate::compose_video::compose_with_clips(&staged, &tracks, &clips, &target, width, height)
    };
    let _ = std::fs::remove_file(&staged);
    result?;
    if !should_replace {
        return Ok(Some(record));
    }
    std::fs::rename(&target, &record.path)
        .or_else(|_| std::fs::copy(&target, &record.path).map(|_| ()))
        .map_err(|error| error.to_string())?;
    let _ = std::fs::remove_file(&target);
    Ok(library::update(&app, &id, |record| {
        record.width = width;
        record.height = height;
        record.duration_ms = duration_ms;
        record.version += 1;
    }))
}
