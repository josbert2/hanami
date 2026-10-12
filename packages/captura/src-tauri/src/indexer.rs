// ── Indexer ──────────────────────────────────────────────────────────────────────────────────────────────────────────
// One background worker reads every screenshot's text (Windows OCR) and, with Intelligence on, asks the local model for
// its title, summary and tags. Base searches all of it. Captures are queued when saved, edited or regenerated, and on
// startup every one still missing something is queued again.
use std::sync::mpsc::{self, Sender};
use std::sync::Mutex;
use std::thread;

use tauri::{AppHandle, Manager};

use crate::{intelligence, library, ocr};

#[derive(Default)]
pub struct Indexer(Mutex<Option<Sender<String>>>);

fn needs_work(app: &AppHandle, record: &library::CaptureRecord) -> bool {
    record.kind == "screenshot" && (record.ocr_text.is_none() || (record.ai_title.is_none() && intelligence::is_ready(app)))
}

fn index(app: &AppHandle, id: &str) {
    let Some(record) = library::get(app, id) else { return };
    if record.kind != "screenshot" {
        return;
    }
    let record = if record.ocr_text.is_none() {
        let text = image::open(&record.path)
            .ok()
            .and_then(|image| ocr::recognize(&image.to_rgba8()).ok())
            .unwrap_or_default();
        match library::update(app, id, |record| record.ocr_text = Some(text.trim().to_string())) {
            Some(record) => record,
            None => return,
        }
    } else {
        record
    };
    if record.ai_title.is_none() && intelligence::is_ready(app) {
        match intelligence::generate(app, &record) {
            Ok(metadata) => {
                library::update(app, id, |record| {
                    record.ai_title = Some(metadata.title);
                    record.ai_summary = Some(metadata.summary);
                    record.ai_tags = metadata.tags;
                });
            }
            Err(error) => eprintln!("captura: no se pudo resumir {id}: {error}"),
        }
    }
}

pub fn start(app: &AppHandle) {
    let (sender, receiver) = mpsc::channel::<String>();
    *app.state::<Indexer>().0.lock().unwrap() = Some(sender);
    let worker_app = app.clone();
    thread::spawn(move || {
        for id in receiver {
            index(&worker_app, &id);
        }
    });
    queue_all(app);
}

pub fn queue(app: &AppHandle, id: &str) {
    if let Some(sender) = app.state::<Indexer>().0.lock().unwrap().as_ref() {
        let _ = sender.send(id.to_string());
    }
}

pub fn queue_all(app: &AppHandle) {
    for record in library::all(app).iter().rev().filter(|record| needs_work(app, record)) {
        queue(app, &record.id);
    }
}

// The editor changed the pixels, or the user wants a new summary: forget what was read and read again.
pub fn reindex(app: &AppHandle, id: &str) {
    library::update(app, id, |record| {
        record.ocr_text = None;
        record.ai_title = None;
        record.ai_summary = None;
        record.ai_tags.clear();
    });
    queue(app, id);
}

#[tauri::command]
pub fn capture_regenerate_summary(app: AppHandle, id: String) {
    reindex(&app, &id);
}
