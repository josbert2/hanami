// ── Capture session ──────────────────────────────────────────────────────────────────────────────────────────────────
// A session is what's on screen between "New capture" and the capture: the bar, one overlay per display and, with
// "Freeze screen" on (the default), a still of every display taken before anything shows. The overlays draw the
// selection; the capture itself always happens here, in physical pixels.
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::thread;
use std::time::Duration;

use image::codecs::png::{CompressionType, FilterType, PngEncoder};
use image::{ImageEncoder, RgbaImage};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_clipboard_manager::ClipboardExt;
use xcap::{Monitor, Window};

use crate::recording::{self, RecordTarget};
use crate::screen_recorder::{Crop, ScreenSource};
use crate::{library, ocr, settings, surfaces};

// Overlays hide before an unfrozen capture; this gives the compositor time to take them off screen.
const HIDE_SETTLE: Duration = Duration::from_millis(160);
const MIN_WINDOW_SIDE: u32 = 40;

pub struct Frame {
    pub monitor_id: u32,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub image: Option<Arc<RgbaImage>>,
    pub png: Arc<OnceLock<Vec<u8>>>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowInfo {
    id: u32,
    title: String,
    app: String,
    x: i32,
    y: i32,
    width: u32,
    height: u32,
}

struct Session {
    // area | display | window | text
    method: String,
    frames: Vec<Frame>,
    windows: Vec<WindowInfo>,
    is_frozen: bool,
}

#[derive(Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Area {
    monitor: usize,
    x: u32,
    y: u32,
    width: u32,
    height: u32,
}

#[derive(Default)]
pub struct Captures {
    session: Mutex<Option<Session>>,
    previous_area: Mutex<Option<(u32, Area)>>,
    countdown: Mutex<u32>,
    is_busy: AtomicBool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FrameInfo {
    index: usize,
    x: i32,
    y: i32,
    width: u32,
    height: u32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionInfo {
    mode: String,
    method: String,
    timer: u32,
    is_frozen: bool,
    frames: Vec<FrameInfo>,
    windows: Vec<WindowInfo>,
}

fn encode_png(image: &RgbaImage) -> Vec<u8> {
    let mut bytes = Vec::new();
    let encoder = PngEncoder::new_with_quality(&mut bytes, CompressionType::Fast, FilterType::NoFilter);
    let _ = encoder.write_image(image.as_raw(), image.width(), image.height(), image::ExtendedColorType::Rgba8);
    bytes
}

// Top-level windows worth capturing, front to back (xcap lists them in z-order), without Captura's own.
fn visible_windows() -> Vec<WindowInfo> {
    let own = std::process::id();
    Window::all()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|window| {
            if window.pid().ok()? == own || window.is_minimized().unwrap_or(true) {
                return None;
            }
            let title = window.title().unwrap_or_default();
            let (width, height) = (window.width().ok()?, window.height().ok()?);
            if title.is_empty() || title == "Program Manager" || width < MIN_WINDOW_SIDE || height < MIN_WINDOW_SIDE {
                return None;
            }
            Some(WindowInfo {
                id: window.id().ok()?,
                app: window.app_name().unwrap_or_default(),
                title,
                x: window.x().ok()?,
                y: window.y().ok()?,
                width,
                height,
            })
        })
        .collect()
}

fn find_monitor(id: u32) -> Result<Monitor, String> {
    Monitor::all()
        .map_err(|error| error.to_string())?
        .into_iter()
        .find(|monitor| monitor.id().ok() == Some(id))
        .ok_or_else(|| "Esa pantalla ya no está conectada".into())
}

// Opens a capture session, or switches the open one to `method`.
pub fn start(app: &AppHandle, method: Option<&str>) {
    let captures = app.state::<Captures>();
    if captures.is_busy.load(Ordering::SeqCst) || recording::is_active(app) {
        return;
    }
    let mut settings = settings::load(app);
    {
        let mut session = captures.session.lock().unwrap();
        if let Some(session) = session.as_mut() {
            if let Some(method) = method {
                session.method = method.into();
                let _ = app.emit("session-method", method);
            }
            return;
        }
    }
    let method = method.unwrap_or(&settings.method).to_string();
    if method != "text" && method != settings.method {
        settings.method = method.clone();
        settings::save(app, &settings);
    }
    surfaces::hide_quick(app);
    surfaces::close_tray(app);
    let is_webpage = settings.mode == "webpage" && method != "text";
    let is_frozen = !is_webpage && (settings.freeze_screen || method == "text");
    let windows = if is_webpage { Vec::new() } else { visible_windows() };
    let monitors = if is_webpage { Vec::new() } else { Monitor::all().unwrap_or_default() };
    let stills: Vec<Option<Arc<RgbaImage>>> =
        monitors.iter().map(|monitor| if is_frozen { monitor.capture_image().ok().map(Arc::new) } else { None }).collect();
    let mut frames = Vec::new();
    for (monitor, image) in monitors.iter().zip(stills) {
        let (Ok(monitor_id), Ok(x), Ok(y), Ok(width), Ok(height)) = (monitor.id(), monitor.x(), monitor.y(), monitor.width(), monitor.height()) else {
            continue;
        };
        let png = Arc::new(OnceLock::new());
        // Encoding starts right away so the overlay's background is ready by the time its page asks for it.
        if let Some(image) = image.clone() {
            let png = png.clone();
            thread::spawn(move || {
                png.get_or_init(|| encode_png(&image));
            });
        }
        frames.push(Frame { monitor_id, x, y, width, height, image, png });
    }
    let bounds: Vec<_> = frames.iter().map(|frame| (frame.x, frame.y, frame.width, frame.height)).collect();
    *captures.session.lock().unwrap() = Some(Session { method, frames, windows, is_frozen });
    for (index, (x, y, width, height)) in bounds.into_iter().enumerate() {
        surfaces::open_overlay(app, index, x, y, width, height);
    }
    surfaces::open_bar(app);
    if settings.mode == "record" && settings.record_camera {
        surfaces::open_camera(app);
    }
}

pub fn cancel(app: &AppHandle) {
    app.state::<Captures>().session.lock().unwrap().take();
    surfaces::close_capture_surfaces(app);
    surfaces::close_camera(app);
    surfaces::restore_quick(app);
}

pub fn frame_png(app: &AppHandle, index: usize) -> Option<Vec<u8>> {
    let (image, png) = {
        let captures = app.state::<Captures>();
        let session = captures.session.lock().unwrap();
        let frame = session.as_ref()?.frames.get(index)?;
        (frame.image.clone()?, frame.png.clone())
    };
    Some(png.get_or_init(|| encode_png(&image)).clone())
}

// Ends the session and runs the timer, if any. Returns the session's frames; after a countdown their stills are dropped,
// since the screen has changed and the capture has to be taken fresh.
fn end_session(app: &AppHandle) -> Option<Vec<Frame>> {
    let session = app.state::<Captures>().session.lock().unwrap().take()?;
    let timer = settings::load(app).timer;
    surfaces::close_capture_surfaces(app);
    if timer > 0 {
        countdown(app, timer);
        return Some(session.frames.into_iter().map(|frame| Frame { image: None, ..frame }).collect());
    }
    if !session.is_frozen {
        thread::sleep(HIDE_SETTLE);
    }
    Some(session.frames)
}

pub fn countdown(app: &AppHandle, seconds: u32) {
    *app.state::<Captures>().countdown.lock().unwrap() = seconds;
    surfaces::open_countdown(app);
    thread::sleep(Duration::from_secs(seconds as u64));
    surfaces::close_countdown(app);
    thread::sleep(HIDE_SETTLE);
}

fn crop(frame: &Frame, area: &Area) -> Result<RgbaImage, String> {
    let width = area.width.min(frame.width.saturating_sub(area.x));
    let height = area.height.min(frame.height.saturating_sub(area.y));
    if width == 0 || height == 0 {
        return Err("El área está vacía".into());
    }
    match &frame.image {
        Some(image) => Ok(image::imageops::crop_imm(image.as_ref(), area.x, area.y, width, height).to_image()),
        None => find_monitor(frame.monitor_id)?.capture_region(area.x, area.y, width, height).map_err(|error| error.to_string()),
    }
}

// What happens after every screenshot: save, copy, pin and show it in Quick Access, as the settings say.
pub fn deliver(app: &AppHandle, image: RgbaImage) -> Result<library::CaptureRecord, String> {
    let settings = settings::load(app);
    let record = library::add(app, &image, "screenshot")?;
    crate::indexer::queue(app, &record.id);
    if settings.copy_to_clipboard {
        library::copy_image(app, &image)?;
    }
    if settings.pin_after_capture {
        surfaces::open_pin(app, &record);
    }
    if settings.open_in_editor {
        surfaces::open_editor(app, &record);
    }
    let _ = app.emit("captured", (&record, settings.show_quick_access));
    surfaces::restore_quick(app);
    Ok(record)
}

// Runs a capture off the main thread (window work there deadlocks on Windows), one at a time.
fn run(app: AppHandle, job: impl FnOnce(&AppHandle) -> Result<(), String> + Send + 'static) {
    thread::spawn(move || {
        let captures = app.state::<Captures>();
        if captures.is_busy.swap(true, Ordering::SeqCst) {
            return;
        }
        if let Err(error) = job(&app) {
            let _ = app.emit("toast", ("error", "No se pudo capturar", error));
            surfaces::restore_quick(&app);
        }
        app.state::<Captures>().is_busy.store(false, Ordering::SeqCst);
    });
}

#[tauri::command]
pub fn get_session(app: AppHandle) -> Option<SessionInfo> {
    let timer = settings::load(&app).timer;
    let captures = app.state::<Captures>();
    let session = captures.session.lock().unwrap();
    let session = session.as_ref()?;
    Some(SessionInfo {
        mode: settings::load(&app).mode,
        method: session.method.clone(),
        timer,
        is_frozen: session.is_frozen,
        frames: session
            .frames
            .iter()
            .enumerate()
            .map(|(index, frame)| FrameInfo { index, x: frame.x, y: frame.y, width: frame.width, height: frame.height })
            .collect(),
        windows: session.windows.clone(),
    })
}

// Window work from the main thread can deadlock on Windows; hotkeys, the tray menu and commands all come through here.
pub fn start_in_background(app: &AppHandle, method: Option<&str>) {
    let (app, method) = (app.clone(), method.map(str::to_string));
    thread::spawn(move || start(&app, method.as_deref()));
}

#[tauri::command]
pub fn set_method(app: AppHandle, method: String) {
    start_in_background(&app, Some(&method));
}

#[tauri::command]
pub fn set_timer(app: AppHandle, seconds: u32) {
    let mut settings = settings::load(&app);
    settings.timer = seconds;
    settings::save(&app, &settings);
}

#[tauri::command]
pub async fn cancel_capture(app: AppHandle) {
    cancel(&app);
}

#[tauri::command]
pub fn countdown_seconds(app: AppHandle) -> u32 {
    *app.state::<Captures>().countdown.lock().unwrap()
}

#[tauri::command]
pub fn capture_area(app: AppHandle, area: Area) {
    run(app, move |app| {
        let frames = end_session(app).ok_or("No hay una captura en curso")?;
        let frame = frames.get(area.monitor).ok_or("Esa pantalla ya no está")?;
        *app.state::<Captures>().previous_area.lock().unwrap() = Some((frame.monitor_id, area));
        deliver(app, crop(frame, &area)?).map(|_| ())
    });
}

#[tauri::command]
pub fn capture_display(app: AppHandle, monitor: usize) {
    run(app, move |app| {
        let frames = end_session(app).ok_or("No hay una captura en curso")?;
        let frame = frames.get(monitor).ok_or("Esa pantalla ya no está")?;
        let image = match &frame.image {
            Some(image) => image.as_ref().clone(),
            None => find_monitor(frame.monitor_id)?.capture_image().map_err(|error| error.to_string())?,
        };
        deliver(app, image).map(|_| ())
    });
}

#[tauri::command]
pub fn capture_window(app: AppHandle, id: u32) {
    run(app, move |app| {
        end_session(app).ok_or("No hay una captura en curso")?;
        let window = Window::all()
            .map_err(|error| error.to_string())?
            .into_iter()
            .find(|window| window.id().ok() == Some(id))
            .ok_or("Esa ventana ya se cerró")?;
        deliver(app, window.capture_image().map_err(|error| error.to_string())?).map(|_| ())
    });
}

#[tauri::command]
pub fn capture_text(app: AppHandle, area: Area) {
    run(app, move |app| {
        let session = app.state::<Captures>().session.lock().unwrap().take().ok_or("No hay una captura en curso")?;
        surfaces::close_capture_surfaces(app);
        let frame = session.frames.get(area.monitor).ok_or("Esa pantalla ya no está")?;
        let text = ocr::recognize(&crop(frame, &area)?)?;
        let text = text.trim();
        if text.is_empty() {
            let _ = app.emit("toast", ("info", "No se encontró texto en el área elegida", ""));
        } else {
            app.clipboard().write_text(text).map_err(|error| error.to_string())?;
            let _ = app.emit("toast", ("success", "Texto copiado", "Pégalo donde quieras"));
        }
        surfaces::restore_quick(app);
        Ok(())
    });
}

pub fn capture_previous_area(app: &AppHandle) {
    let Some((monitor_id, area)) = *app.state::<Captures>().previous_area.lock().unwrap() else {
        let _ = app.emit("toast", ("info", "Todavía no hay un área anterior", "Captura un área primero"));
        return;
    };
    run(app.clone(), move |app| {
        let timer = settings::load(app).timer;
        if timer > 0 {
            countdown(app, timer);
        }
        let frame = Frame { monitor_id, x: 0, y: 0, width: u32::MAX, height: u32::MAX, image: None, png: Default::default() };
        deliver(app, crop(&frame, &area)?).map(|_| ())
    });
}

#[tauri::command]
pub fn set_mode(app: AppHandle, mode: String) {
    let mut settings = settings::load(&app);
    let previous_mode = std::mem::replace(&mut settings.mode, mode.clone());
    settings::save(&app, &settings);
    let _ = app.emit("session-mode", &mode);
    // Web captures don't use the screen: switching into or out of them reopens the session without or with overlays.
    if (mode == "webpage") != (previous_mode == "webpage") && app.state::<Captures>().session.lock().unwrap().is_some() {
        let app = app.clone();
        thread::spawn(move || {
            cancel(&app);
            start(&app, None);
        });
        return;
    }
    thread::spawn(move || {
        if mode == "record" && settings.record_camera {
            surfaces::open_camera(&app);
        } else {
            surfaces::close_camera(&app);
        }
    });
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum RecordRequest {
    Display { monitor: usize },
    Window { id: u32 },
    Area { area: Area },
}

fn record_target(session: &Session, request: RecordRequest) -> Option<RecordTarget> {
    match request {
        RecordRequest::Display { monitor } => {
            let frame = session.frames.get(monitor)?;
            Some(RecordTarget { source: ScreenSource::Monitor(frame.monitor_id), crop: None, bounds: (frame.x, frame.y, frame.width, frame.height) })
        }
        RecordRequest::Window { id } => {
            let window = session.windows.iter().find(|window| window.id == id)?;
            Some(RecordTarget { source: ScreenSource::Window(id), crop: None, bounds: (window.x, window.y, window.width, window.height) })
        }
        RecordRequest::Area { area } => {
            let frame = session.frames.get(area.monitor)?;
            Some(RecordTarget {
                source: ScreenSource::Monitor(frame.monitor_id),
                crop: Some(Crop { x: area.x, y: area.y, width: area.width, height: area.height }),
                bounds: (frame.x + area.x as i32, frame.y + area.y as i32, area.width, area.height),
            })
        }
    }
}

#[tauri::command]
pub fn start_recording(app: AppHandle, request: RecordRequest) {
    thread::spawn(move || {
        let Some(session) = app.state::<Captures>().session.lock().unwrap().take() else { return };
        surfaces::close_capture_surfaces(&app);
        match record_target(&session, request) {
            Some(target) => recording::start(&app, target),
            None => {
                let _ = app.emit("toast", ("error", "No se pudo empezar a grabar", "Lo que elegiste ya no está en pantalla"));
            }
        }
    });
}

#[tauri::command]
pub fn start_scroll_capture(app: AppHandle, area: Area, is_auto: bool) {
    thread::spawn(move || {
        let Some(session) = app.state::<Captures>().session.lock().unwrap().take() else { return };
        surfaces::close_capture_surfaces(&app);
        let Some(frame) = session.frames.get(area.monitor) else { return };
        let scroll_area = crate::scroll_capture::ScrollArea {
            monitor_id: frame.monitor_id,
            screen_x: frame.x,
            screen_y: frame.y,
            x: area.x,
            y: area.y,
            width: area.width,
            height: area.height,
        };
        thread::sleep(HIDE_SETTLE);
        crate::scroll_capture::start(&app, scroll_area, is_auto);
    });
}

#[tauri::command]
pub fn capture_webpage(app: AppHandle, request: crate::web_capture::WebCaptureRequest) {
    run(app, move |app| {
        app.state::<Captures>().session.lock().unwrap().take();
        surfaces::close_capture_surfaces(app);
        let _ = app.emit("toast", ("info", "Capturando la página…", ""));
        surfaces::restore_quick(app);
        let (image, url) = crate::web_capture::capture(app, &request)?;
        let record = deliver(app, image)?;
        library::update(app, &record.id, |record| record.page_url = Some(url));
        Ok(())
    });
}
