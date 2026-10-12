// ── Scrolling capture ────────────────────────────────────────────────────────────────────────────────────────────────
// Captures an area over and over while it scrolls (by itself, with wheel events Captura sends, or by the user's hand) and
// stitches the frames: each new frame is matched against the previous one by row fingerprints to find how far the
// content moved, and only the rows that came into view are appended. Rows that never move at the bottom (a sticky
// footer) are held back and added once at the end; a sticky header never moves, so it simply never gets appended.
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use image::codecs::png::{CompressionType, FilterType as PngFilter, PngEncoder};
use image::{imageops, ImageEncoder, RgbaImage};
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use xcap::Monitor;

use crate::{session, surfaces};

const AUTO_STEP_DELAY: Duration = Duration::from_millis(260);
const MANUAL_STEP_DELAY: Duration = Duration::from_millis(120);
const WHEEL_NOTCHES_PER_STEP: i32 = 3;
const WHEEL_DELTA: i32 = 120;
const STALLED_STEPS_TO_FINISH: u32 = 3;
const MAX_HEIGHT_PX: u32 = 32_000;
const MIN_OVERLAP_ROWS: usize = 40;
const MIN_COMPARED_ROWS: usize = 20;
const MIN_MATCH_SCORE: f64 = 0.7;
const SAMPLE_STEP_PX: usize = 4;
const PREVIEW_WIDTH_PX: u32 = 260;

#[derive(Clone, Copy)]
pub struct ScrollArea {
    pub monitor_id: u32,
    pub screen_x: i32,
    pub screen_y: i32,
    pub x: u32,
    pub y: u32,
    pub width: u32,
    pub height: u32,
}

struct Stitch {
    image: RgbaImage,
    previous_rows: Vec<Option<u64>>,
    footer_rows: Option<usize>,
    last_frame: RgbaImage,
}

struct ActiveScroll {
    stop: Arc<AtomicBool>,
    is_cancelled: Arc<AtomicBool>,
    is_auto: Arc<AtomicBool>,
    preview: Arc<Mutex<Vec<u8>>>,
}

#[derive(Default)]
pub struct ScrollCaptures(Mutex<Option<ActiveScroll>>);

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScrollProgress {
    height: u32,
    is_auto: bool,
}

// A row's fingerprint, or None when the row is one flat color (those match anything and would fool the search).
fn row_fingerprints(image: &RgbaImage) -> Vec<Option<u64>> {
    let width = image.width() as usize;
    let raw = image.as_raw();
    (0..image.height() as usize)
        .map(|row| {
            let start = row * width * 4;
            let pixels = &raw[start..start + width * 4];
            let first = &pixels[0..4];
            let mut is_flat = true;
            let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
            for column in (0..width).step_by(SAMPLE_STEP_PX) {
                let pixel = &pixels[column * 4..column * 4 + 3];
                if pixel != &first[0..3] {
                    is_flat = false;
                }
                for &byte in pixel {
                    hash = (hash ^ byte as u64).wrapping_mul(0x0100_0000_01b3);
                }
            }
            (!is_flat).then_some(hash)
        })
        .collect()
}

// How many rows the content moved up between two frames, if it can be told.
fn find_shift(previous: &[Option<u64>], next: &[Option<u64>]) -> Option<usize> {
    let height = previous.len().min(next.len());
    let mut best: Option<(usize, f64)> = None;
    for shift in 1..height.saturating_sub(MIN_OVERLAP_ROWS) {
        let (mut compared, mut matched) = (0usize, 0usize);
        for row in 0..height - shift {
            if let (Some(next_row), Some(previous_row)) = (next[row], previous[row + shift]) {
                compared += 1;
                if next_row == previous_row {
                    matched += 1;
                }
            }
        }
        if compared < MIN_COMPARED_ROWS {
            continue;
        }
        let score = matched as f64 / compared as f64;
        if score >= MIN_MATCH_SCORE && best.is_none_or(|(_, best_score)| score > best_score) {
            best = Some((shift, score));
        }
    }
    best.map(|(shift, _)| shift)
}

fn static_bottom_rows(previous: &[Option<u64>], next: &[Option<u64>]) -> usize {
    let height = previous.len().min(next.len());
    (0..height).rev().take_while(|&row| previous[row] == next[row]).count().min(height / 3)
}

fn append_rows(target: &RgbaImage, source: &RgbaImage, from_row: u32, row_count: u32) -> RgbaImage {
    let mut stitched = RgbaImage::new(target.width(), target.height() + row_count);
    imageops::replace(&mut stitched, target, 0, 0);
    let piece = imageops::crop_imm(source, 0, from_row, source.width(), row_count).to_image();
    imageops::replace(&mut stitched, &piece, 0, target.height() as i64);
    stitched
}

impl Stitch {
    fn new(frame: RgbaImage) -> Self {
        Self { previous_rows: row_fingerprints(&frame), image: frame.clone(), footer_rows: None, last_frame: frame }
    }

    // Adds a frame; returns whether the content moved.
    fn add(&mut self, frame: RgbaImage) -> bool {
        let rows = row_fingerprints(&frame);
        let Some(shift) = find_shift(&self.previous_rows, &rows) else {
            self.last_frame = frame;
            return false;
        };
        let height = frame.height() as usize;
        let footer = match self.footer_rows {
            Some(footer) => footer,
            None => {
                let footer = static_bottom_rows(&self.previous_rows, &rows);
                self.image = imageops::crop_imm(&self.image, 0, 0, self.image.width(), self.image.height() - footer as u32).to_image();
                self.footer_rows = Some(footer);
                footer
            }
        };
        let new_rows = shift.min(height.saturating_sub(footer));
        if new_rows > 0 {
            self.image = append_rows(&self.image, &frame, (height - footer - new_rows) as u32, new_rows as u32);
        }
        self.previous_rows = rows;
        self.last_frame = frame;
        true
    }

    fn finish(self) -> RgbaImage {
        let footer = self.footer_rows.unwrap_or(0) as u32;
        if footer == 0 {
            return self.image;
        }
        append_rows(&self.image, &self.last_frame, self.last_frame.height() - footer, footer)
    }
}

fn scroll_wheel(area: &ScrollArea) {
    use windows::Win32::UI::Input::KeyboardAndMouse::{SendInput, INPUT, INPUT_0, INPUT_MOUSE, MOUSEEVENTF_WHEEL, MOUSEINPUT};
    use windows::Win32::UI::WindowsAndMessaging::SetCursorPos;
    let center_x = area.screen_x + area.x as i32 + area.width as i32 / 2;
    let center_y = area.screen_y + area.y as i32 + area.height as i32 / 2;
    let wheel = INPUT {
        r#type: INPUT_MOUSE,
        Anonymous: INPUT_0 {
            mi: MOUSEINPUT { mouseData: (-WHEEL_DELTA * WHEEL_NOTCHES_PER_STEP) as u32, dwFlags: MOUSEEVENTF_WHEEL, ..Default::default() },
        },
    };
    unsafe {
        let _ = SetCursorPos(center_x, center_y);
        SendInput(&[wheel], std::mem::size_of::<INPUT>() as i32);
    }
}

fn preview_png(image: &RgbaImage) -> Vec<u8> {
    let height = (image.height() as u64 * PREVIEW_WIDTH_PX as u64 / image.width().max(1) as u64).max(1) as u32;
    let small = imageops::resize(image, PREVIEW_WIDTH_PX, height, imageops::FilterType::Triangle);
    let mut bytes = Vec::new();
    let _ = PngEncoder::new_with_quality(&mut bytes, CompressionType::Fast, PngFilter::NoFilter).write_image(
        small.as_raw(),
        small.width(),
        small.height(),
        image::ExtendedColorType::Rgba8,
    );
    bytes
}

fn capture(monitor: &Monitor, area: &ScrollArea) -> Option<RgbaImage> {
    monitor.capture_region(area.x, area.y, area.width, area.height).ok()
}

pub fn start(app: &AppHandle, area: ScrollArea, is_auto: bool) {
    let Some(monitor) = Monitor::all().ok().and_then(|monitors| monitors.into_iter().find(|monitor| monitor.id().ok() == Some(area.monitor_id))) else {
        let _ = app.emit("toast", ("error", "No se pudo capturar", "Esa pantalla ya no está conectada"));
        return;
    };
    let scroll = ActiveScroll {
        stop: Arc::new(AtomicBool::new(false)),
        is_cancelled: Arc::new(AtomicBool::new(false)),
        is_auto: Arc::new(AtomicBool::new(is_auto)),
        preview: Arc::new(Mutex::new(Vec::new())),
    };
    let (stop, is_cancelled, auto_flag, preview) = (scroll.stop.clone(), scroll.is_cancelled.clone(), scroll.is_auto.clone(), scroll.preview.clone());
    *app.state::<ScrollCaptures>().0.lock().unwrap() = Some(scroll);
    surfaces::open_scroll_preview(app, (area.screen_x + area.x as i32, area.screen_y + area.y as i32, area.width, area.height));
    thread::sleep(MANUAL_STEP_DELAY);
    let Some(first) = capture(&monitor, &area) else { return };
    let mut stitch = Stitch::new(first);
    let mut stalled_steps = 0;
    while !stop.load(Ordering::Relaxed) {
        let is_auto_now = auto_flag.load(Ordering::Relaxed);
        if is_auto_now {
            scroll_wheel(&area);
        }
        thread::sleep(if is_auto_now { AUTO_STEP_DELAY } else { MANUAL_STEP_DELAY });
        let Some(frame) = capture(&monitor, &area) else { break };
        let did_move = stitch.add(frame);
        stalled_steps = if did_move { 0 } else { stalled_steps + 1 };
        *preview.lock().unwrap() = preview_png(&stitch.image);
        let _ = app.emit("scroll-progress", ScrollProgress { height: stitch.image.height(), is_auto: is_auto_now });
        if stitch.image.height() >= MAX_HEIGHT_PX || (is_auto_now && stalled_steps >= STALLED_STEPS_TO_FINISH) {
            break;
        }
    }
    app.state::<ScrollCaptures>().0.lock().unwrap().take();
    surfaces::close_scroll_preview(app);
    if is_cancelled.load(Ordering::Relaxed) {
        surfaces::restore_quick(app);
        return;
    }
    if let Err(error) = session::deliver(app, stitch.finish()) {
        let _ = app.emit("toast", ("error", "No se pudo guardar la captura", error));
    }
}

pub fn preview(app: &AppHandle) -> Option<Vec<u8>> {
    let scrolls = app.state::<ScrollCaptures>();
    let active = scrolls.0.lock().unwrap();
    let bytes = active.as_ref()?.preview.lock().unwrap().clone();
    (!bytes.is_empty()).then_some(bytes)
}

#[tauri::command]
pub fn scroll_capture_finish(app: AppHandle) {
    if let Some(scroll) = app.state::<ScrollCaptures>().0.lock().unwrap().as_ref() {
        scroll.stop.store(true, Ordering::Relaxed);
    }
}

#[tauri::command]
pub fn scroll_capture_cancel(app: AppHandle) {
    if let Some(scroll) = app.state::<ScrollCaptures>().0.lock().unwrap().as_ref() {
        scroll.is_cancelled.store(true, Ordering::Relaxed);
        scroll.stop.store(true, Ordering::Relaxed);
    }
}

#[tauri::command]
pub fn scroll_capture_set_auto(app: AppHandle, is_auto: bool) {
    if let Some(scroll) = app.state::<ScrollCaptures>().0.lock().unwrap().as_ref() {
        scroll.is_auto.store(is_auto, Ordering::Relaxed);
    }
}
