// ── Recording ────────────────────────────────────────────────────────────────────────────────────────────────────────
// A recording keeps every track apart, like Shotbase: screen segments (one per stretch between pauses), the cursor's
// path and clicks, the microphone and the system's sound, in recordings/<id>/ of the app's data folder. Stopping joins
// them into the MP4 that lands in the captures folder; the raw tracks stay for the Motion editor.
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use chrono::Local;
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

use crate::audio_recorder::{AudioRecorder, AudioSource};
use crate::cursor_tracker::CursorTracker;
use crate::recording_clock::RecordingClock;
use crate::screen_recorder::{Crop, ScreenSegment, ScreenSource, SegmentOptions};
use crate::{library, session, settings, surfaces};

const STOP_HOTKEY: &str = "ctrl+alt+enter";
const RESTART_HOTKEY: &str = "ctrl+alt+backspace";
const PAUSE_HOTKEY: &str = "ctrl+alt+p";

#[derive(Clone)]
pub struct RecordTarget {
    pub source: ScreenSource,
    pub crop: Option<Crop>,
    // The recorded region on the virtual desktop, in physical pixels.
    pub bounds: (i32, i32, u32, u32),
}

struct ActiveRecording {
    target: RecordTarget,
    options: SegmentOptions,
    folder: PathBuf,
    clock: Arc<RecordingClock>,
    segment: Option<ScreenSegment>,
    finished_segments: Vec<(PathBuf, (u32, u32))>,
    microphone: Option<AudioRecorder>,
    system_audio: Option<AudioRecorder>,
    cursor: CursorTracker,
}

#[derive(Default)]
pub struct Recordings(Mutex<Option<ActiveRecording>>);

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecordingState {
    is_recording: bool,
    is_paused: bool,
    elapsed_ms: u64,
    has_microphone: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RecordingMetadata {
    bounds: (i32, i32, u32, u32),
    fps: u32,
    duration_ms: u64,
    segments: Vec<String>,
    microphone: Option<String>,
    system_audio: Option<String>,
}

fn file_name_of(path: &Path) -> String {
    path.file_name().map(|name| name.to_string_lossy().to_string()).unwrap_or_default()
}

pub fn is_active(app: &AppHandle) -> bool {
    app.state::<Recordings>().0.lock().unwrap().is_some()
}

fn current_state(app: &AppHandle) -> RecordingState {
    let recordings = app.state::<Recordings>();
    let active = recordings.0.lock().unwrap();
    match active.as_ref() {
        Some(recording) => RecordingState {
            is_recording: true,
            is_paused: recording.clock.is_paused(),
            elapsed_ms: recording.clock.elapsed_ms(),
            has_microphone: recording.microphone.is_some(),
        },
        None => RecordingState { is_recording: false, is_paused: false, elapsed_ms: 0, has_microphone: false },
    }
}

fn broadcast(app: &AppHandle) {
    let _ = app.emit("recording-state", current_state(app));
}

fn warn(app: &AppHandle, title: &str, detail: impl Into<String>) {
    let _ = app.emit("toast", ("error", title, detail.into()));
}

fn register_hotkeys(app: &AppHandle) {
    for (keys, action) in [(STOP_HOTKEY, "stop"), (RESTART_HOTKEY, "restart"), (PAUSE_HOTKEY, "pause")] {
        let _ = app.global_shortcut().on_shortcut(keys, move |app, _shortcut, event| {
            if event.state != ShortcutState::Pressed {
                return;
            }
            let app = app.clone();
            std::thread::spawn(move || match action {
                "stop" => stop(&app),
                "restart" => restart(&app),
                _ => toggle_pause(&app),
            });
        });
    }
}

fn unregister_hotkeys(app: &AppHandle) {
    for keys in [STOP_HOTKEY, RESTART_HOTKEY, PAUSE_HOTKEY] {
        let _ = app.global_shortcut().unregister(keys);
    }
}

fn recordings_folder(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map(|dir| dir.join("recordings")).map_err(|error| error.to_string())
}

fn begin(app: &AppHandle, target: RecordTarget) -> Result<(), String> {
    let settings = settings::load(app);
    let folder = recordings_folder(app)?.join(Local::now().format("%Y%m%d-%H%M%S%3f").to_string());
    std::fs::create_dir_all(&folder).map_err(|error| error.to_string())?;
    let options = SegmentOptions {
        source: target.source,
        crop: target.crop,
        fps: settings.recording_fps,
        is_high_quality: settings.recording_quality == "high",
        shows_cursor: settings.recording_shows_cursor,
    };
    let clock = Arc::new(RecordingClock::new());
    let segment = ScreenSegment::start(folder.join("segment-0.mp4"), options.clone())?;
    let start_audio = |is_enabled: bool, source: AudioSource, file: &str| {
        if !is_enabled {
            return None;
        }
        AudioRecorder::start(source, folder.join(file), clock.pause_flag())
            .map_err(|error| warn(app, "No se pudo grabar el audio", error))
            .ok()
    };
    let microphone = start_audio(settings.record_microphone, AudioSource::Microphone, "microphone.wav");
    let system_audio = start_audio(settings.record_system_audio, AudioSource::System, "system.wav");
    let cursor = CursorTracker::start((target.bounds.0, target.bounds.1), clock.clone());
    *app.state::<Recordings>().0.lock().unwrap() = Some(ActiveRecording {
        target: target.clone(),
        options,
        folder,
        clock,
        segment: Some(segment),
        finished_segments: Vec::new(),
        microphone,
        system_audio,
        cursor,
    });
    surfaces::open_recording_controls(app, target.bounds);
    if target.crop.is_some() {
        surfaces::open_recording_area(app, target.bounds);
    }
    register_hotkeys(app);
    broadcast(app);
    Ok(())
}

// Starts recording `target` after the capture bar's timer, if one is set.
pub fn start(app: &AppHandle, target: RecordTarget) {
    let timer = settings::load(app).timer;
    if timer > 0 {
        session::countdown(app, timer);
    }
    if let Err(error) = begin(app, target) {
        surfaces::close_recording_surfaces(app);
        warn(app, "No se pudo empezar a grabar", error);
    }
}

fn take_active(app: &AppHandle) -> Option<ActiveRecording> {
    let active = app.state::<Recordings>().0.lock().unwrap().take();
    unregister_hotkeys(app);
    surfaces::close_recording_surfaces(app);
    active
}

pub fn toggle_pause(app: &AppHandle) {
    let recordings = app.state::<Recordings>();
    let mut active = recordings.0.lock().unwrap();
    let Some(recording) = active.as_mut() else { return };
    if recording.clock.is_paused() {
        let path = recording.folder.join(format!("segment-{}.mp4", recording.finished_segments.len()));
        match ScreenSegment::start(path, recording.options.clone()) {
            Ok(segment) => {
                recording.segment = Some(segment);
                recording.clock.resume();
            }
            Err(error) => warn(app, "No se pudo reanudar", error),
        }
    } else if let Some(segment) = recording.segment.take() {
        recording.clock.pause();
        let path = segment.path.clone();
        match segment.finish() {
            Ok(size) => recording.finished_segments.push((path, size)),
            Err(error) => warn(app, "Se perdió un tramo de la grabación", error),
        }
    }
    drop(active);
    broadcast(app);
}

fn discard(recording: ActiveRecording) {
    drop(recording.segment);
    for audio in [recording.microphone, recording.system_audio].into_iter().flatten() {
        audio.finish();
    }
    let _ = recording.cursor.finish();
    let _ = std::fs::remove_dir_all(&recording.folder);
}

pub fn cancel(app: &AppHandle) {
    if let Some(recording) = take_active(app) {
        discard(recording);
    }
    broadcast(app);
    surfaces::restore_quick(app);
}

pub fn restart(app: &AppHandle) {
    let Some(recording) = take_active(app) else { return };
    let target = recording.target.clone();
    discard(recording);
    if let Err(error) = begin(app, target) {
        warn(app, "No se pudo reiniciar la grabación", error);
        broadcast(app);
    }
}

fn finalize(app: &AppHandle, mut recording: ActiveRecording) -> Result<(), String> {
    if let Some(segment) = recording.segment.take() {
        let path = segment.path.clone();
        let size = segment.finish()?;
        recording.finished_segments.push((path, size));
    }
    let duration_ms = recording.clock.elapsed_ms();
    let audio_tracks: Vec<PathBuf> = [recording.microphone.take(), recording.system_audio.take()]
        .into_iter()
        .flatten()
        .map(|audio| {
            let path = audio.path.clone();
            audio.finish();
            path
        })
        .collect();
    let cursor_events = recording.cursor.finish();
    let _ = std::fs::write(recording.folder.join("cursor.json"), serde_json::to_string(&cursor_events).unwrap_or_default());
    let (first_path, (width, height)) = recording.finished_segments.first().cloned().ok_or("La grabación quedó vacía")?;
    let metadata = RecordingMetadata {
        bounds: recording.target.bounds,
        fps: recording.options.fps,
        duration_ms,
        segments: recording.finished_segments.iter().map(|(path, _)| file_name_of(path)).collect(),
        microphone: audio_tracks.iter().find(|path| file_name_of(path) == "microphone.wav").map(|path| file_name_of(path)),
        system_audio: audio_tracks.iter().find(|path| file_name_of(path) == "system.wav").map(|path| file_name_of(path)),
    };
    let _ = std::fs::write(recording.folder.join("metadata.json"), serde_json::to_string_pretty(&metadata).unwrap_or_default());

    let settings = settings::load(app);
    let captures_folder = settings::captures_folder(app, &settings);
    std::fs::create_dir_all(&captures_folder).map_err(|error| error.to_string())?;
    let output = library::unique_file(&captures_folder, "Grabación", "mp4");
    let segments: Vec<&Path> = recording.finished_segments.iter().map(|(path, _)| path.as_path()).collect();
    let audio: Vec<&Path> = audio_tracks.iter().map(PathBuf::as_path).collect();
    let is_single_silent_segment = segments.len() == 1 && audio.is_empty();
    if is_single_silent_segment {
        std::fs::copy(&first_path, &output).map_err(|error| error.to_string())?;
    } else {
        crate::compose_video::compose(&segments, &audio, &output, width, height)?;
    }
    let record = library::add_file(app, &output, "recording", width, height, duration_ms, recording.folder.to_string_lossy().to_string())?;
    if settings.copy_recording_to_clipboard {
        let _ = library::copy_record(app, &record);
    }
    let _ = app.emit("captured", (&record, settings.show_recording_quick_access));
    surfaces::restore_quick(app);
    Ok(())
}

pub fn stop(app: &AppHandle) {
    let Some(recording) = take_active(app) else { return };
    broadcast(app);
    let _ = app.emit("toast", ("info", "Preparando la grabación…", ""));
    surfaces::restore_quick(app);
    if let Err(error) = finalize(app, recording) {
        warn(app, "No se pudo guardar la grabación", error);
    }
}

fn in_background(app: AppHandle, job: fn(&AppHandle)) {
    std::thread::spawn(move || job(&app));
}

#[tauri::command]
pub fn recording_state(app: AppHandle) -> RecordingState {
    current_state(&app)
}

#[tauri::command]
pub fn recording_toggle_pause(app: AppHandle) {
    in_background(app, toggle_pause);
}

#[tauri::command]
pub fn recording_stop(app: AppHandle) {
    in_background(app, stop);
}

#[tauri::command]
pub fn recording_restart(app: AppHandle) {
    in_background(app, restart);
}

#[tauri::command]
pub fn recording_cancel(app: AppHandle) {
    in_background(app, cancel);
}
