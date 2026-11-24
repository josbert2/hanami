// ── Surfaces ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// Every window of the app is a borderless, transparent page of the same UI; the page picks what to draw from its label
// (src/main.tsx). Sizes follow Shotbase (docs/referencia-shotbase-detalles.md §5): capture bar 800×66, Capture Tray 320
// tall, pins between 150×100 and 1600×1200.
use std::sync::Mutex;

use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

use crate::library::{self, CaptureRecord};

pub const BAR: &str = "bar";
pub const QUICK: &str = "quick";
pub const TRAY: &str = "tray";
pub const COUNTDOWN: &str = "countdown";
pub const OVERLAY_PREFIX: &str = "overlay-";
pub const PIN_PREFIX: &str = "pin-";
pub const EDITOR_PREFIX: &str = "editor-";
pub const RECORDING_CONTROLS: &str = "recording";
pub const RECORDING_AREA: &str = "recording-area";
pub const CAMERA: &str = "camera";
pub const DASHBOARD: &str = "dashboard";
pub const SCROLL_PREVIEW: &str = "scroll-preview";

const BAR_SIZE: (f64, f64) = (800.0, 66.0);
const BAR_BOTTOM_GAP: f64 = 40.0;
const QUICK_WIDTH: f64 = 272.0;
const QUICK_MARGIN: f64 = 12.0;
const TRAY_HEIGHT: f64 = 320.0;
const TRAY_MAX_WIDTH: f64 = 1120.0;
const TRAY_BOTTOM_GAP: f64 = 24.0;
const COUNTDOWN_SIZE: f64 = 168.0;
const PIN_MAX_SIDE: f64 = 560.0;
const PIN_MIN: (f64, f64) = (150.0, 100.0);
const EDITOR_SIZE: (f64, f64) = (1000.0, 700.0);
const RECORDING_CONTROLS_SIZE: (f64, f64) = (360.0, 56.0);
const RECORDING_CONTROLS_GAP: f64 = 24.0;
const RECORDING_AREA_OUTSET: f64 = 4.0;
const CAMERA_SIDE: f64 = 200.0;
const CAMERA_MARGIN: f64 = 32.0;
const EDITOR_MIN_SIZE: (f64, f64) = (980.0, 640.0);
const DASHBOARD_SIZE: (f64, f64) = (1200.0, 800.0);
const SCROLL_PREVIEW_WIDTH: f64 = 300.0;
const SCROLL_PREVIEW_MAX_HEIGHT: f64 = 640.0;
const SCROLL_PREVIEW_MIN_HEIGHT: f64 = 320.0;
const SCROLL_PREVIEW_GAP: f64 = 16.0;
const DASHBOARD_MIN_SIZE: (f64, f64) = (900.0, 600.0);

// Where the capture bar sits: horizontal center and bottom edge in physical pixels, and its display's scale. It grows
// upwards when a popover opens.
#[derive(Default)]
pub struct BarAnchor(Mutex<Option<(i32, i32, f64)>>);

pub struct Display {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub scale: f64,
}

fn surface<'app>(app: &'app AppHandle, label: &str) -> WebviewWindowBuilder<'app, tauri::Wry, AppHandle> {
    WebviewWindowBuilder::new(app, label, WebviewUrl::App("index.html".into()))
        .title("Captura")
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .skip_taskbar(true)
        .resizable(false)
        .always_on_top(true)
        .visible(false)
}

fn place(window: &WebviewWindow, x: i32, y: i32, width: u32, height: u32) {
    let _ = window.set_position(PhysicalPosition::new(x, y));
    let _ = window.set_size(PhysicalSize::new(width, height));
}

pub fn display_at_cursor(app: &AppHandle) -> Option<Display> {
    let cursor = app.cursor_position().ok();
    let monitor = cursor
        .and_then(|point| app.monitor_from_point(point.x, point.y).ok().flatten())
        .or_else(|| app.primary_monitor().ok().flatten())?;
    let area = monitor.work_area();
    Some(Display {
        x: area.position.x,
        y: area.position.y,
        width: area.size.width,
        height: area.size.height,
        scale: monitor.scale_factor(),
    })
}

fn primary_work_area(app: &AppHandle) -> Option<Display> {
    let monitor = app.primary_monitor().ok().flatten()?;
    let area = monitor.work_area();
    Some(Display {
        x: area.position.x,
        y: area.position.y,
        width: area.size.width,
        height: area.size.height,
        scale: monitor.scale_factor(),
    })
}

// ── Capture overlays and bar ──

pub fn open_overlay(app: &AppHandle, index: usize, x: i32, y: i32, width: u32, height: u32) {
    let label = format!("{OVERLAY_PREFIX}{index}");
    if let Ok(window) = surface(app, &label).focused(false).build() {
        place(&window, x, y, width, height);
    }
}

pub fn open_bar(app: &AppHandle) {
    let Some(display) = display_at_cursor(app) else { return };
    let center = display.x + display.width as i32 / 2;
    let bottom = display.y + display.height as i32 - (BAR_BOTTOM_GAP * display.scale) as i32;
    *app.state::<BarAnchor>().0.lock().unwrap() = Some((center, bottom, display.scale));
    if let Ok(window) = surface(app, BAR).build() {
        place_bar(&window, center, bottom, display.scale, BAR_SIZE.1);
    }
}

fn place_bar(window: &WebviewWindow, center: i32, bottom: i32, scale: f64, height: f64) {
    let width = (BAR_SIZE.0 * scale) as u32;
    let height = (height * scale) as u32;
    place(window, center - width as i32 / 2, bottom - height as i32, width, height);
}

// The bar's popovers open above it: the window grows upwards and keeps its bottom edge.
#[tauri::command]
pub fn bar_resize(app: AppHandle, height: f64) {
    let Some(window) = app.get_webview_window(BAR) else { return };
    if let Some((center, bottom, scale)) = *app.state::<BarAnchor>().0.lock().unwrap() {
        place_bar(&window, center, bottom, scale, height.max(BAR_SIZE.1));
    }
}

// Raises the bar again after an overlay takes the focus (they are all topmost, and the last one activated wins).
pub fn raise_bar(app: &AppHandle) {
    if let Some(bar) = app.get_webview_window(BAR) {
        let _ = bar.set_always_on_top(false);
        let _ = bar.set_always_on_top(true);
    }
}

pub fn close_capture_surfaces(app: &AppHandle) {
    for (label, window) in app.webview_windows() {
        if label == BAR || label.starts_with(OVERLAY_PREFIX) {
            let _ = window.destroy();
        }
    }
}

// ── Quick Access ──

pub fn open_quick(app: &AppHandle) {
    let _ = surface(app, QUICK).focused(false).build();
}

// The Quick Access stack sits in the bottom-left corner of the main display and is as tall as its cards.
#[tauri::command]
pub fn quick_layout(app: AppHandle, height: f64) {
    let (Some(window), Some(display)) = (app.get_webview_window(QUICK), primary_work_area(&app)) else { return };
    if height <= 0.0 {
        let _ = window.hide();
        return;
    }
    let width = (QUICK_WIDTH * display.scale) as u32;
    let height = ((height + QUICK_MARGIN * 2.0) * display.scale) as u32;
    place(&window, display.x, display.y + display.height as i32 - height as i32, width, height);
    if app.get_webview_window(BAR).is_none() {
        let _ = window.show();
    }
}

pub fn hide_quick(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(QUICK) {
        let _ = window.hide();
    }
}

pub fn restore_quick(app: &AppHandle) {
    let _ = app.emit_to(QUICK, "quick-restore", ());
}

// ── Capture Tray ──

pub fn toggle_tray(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(TRAY) {
        let _ = window.destroy();
        return;
    }
    let Some(display) = display_at_cursor(app) else { return };
    let width = ((display.width as f64 / display.scale) - 64.0).min(TRAY_MAX_WIDTH).max(400.0);
    let (width, height) = ((width * display.scale) as u32, (TRAY_HEIGHT * display.scale) as u32);
    let x = display.x + (display.width as i32 - width as i32) / 2;
    let y = display.y + display.height as i32 - height as i32 - (TRAY_BOTTOM_GAP * display.scale) as i32;
    if let Ok(window) = surface(app, TRAY).build() {
        place(&window, x, y, width, height);
    }
}

pub fn close_tray(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(TRAY) {
        let _ = window.destroy();
    }
}

#[tauri::command]
pub async fn tray_toggle(app: AppHandle) {
    toggle_tray(&app);
}

#[tauri::command]
pub async fn tray_close(app: AppHandle) {
    close_tray(&app);
}

// ── Countdown ──

pub fn open_countdown(app: &AppHandle) {
    let Some(display) = display_at_cursor(app) else { return };
    let side = (COUNTDOWN_SIZE * display.scale) as u32;
    let x = display.x + (display.width as i32 - side as i32) / 2;
    let y = display.y + (display.height as i32 - side as i32) / 2;
    if let Ok(window) = surface(app, COUNTDOWN).focused(false).build() {
        place(&window, x, y, side, side);
    }
}

pub fn close_countdown(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(COUNTDOWN) {
        let _ = window.destroy();
    }
}

// ── Pinned captures ──

pub fn open_pin(app: &AppHandle, record: &CaptureRecord) {
    let label = format!("{PIN_PREFIX}{}", record.id);
    if let Some(window) = app.get_webview_window(&label) {
        let _ = window.set_focus();
        return;
    }
    let Some(display) = display_at_cursor(app) else { return };
    // Physical pixels of the capture shown at their logical size, shrunk to fit and never below the minimum.
    let (mut width, mut height) = (record.width as f64 / display.scale, record.height as f64 / display.scale);
    let shrink = (PIN_MAX_SIDE / width.max(height)).min(1.0);
    width *= shrink;
    height *= shrink;
    let grow = (PIN_MIN.0 / width).max(PIN_MIN.1 / height).max(1.0);
    width *= grow;
    height *= grow;
    let (width, height) = ((width * display.scale) as u32, (height * display.scale) as u32);
    let x = display.x + (display.width as i32 - width as i32) / 2;
    let y = display.y + (display.height as i32 - height as i32) / 2;
    if let Ok(window) = surface(app, &label).build() {
        place(&window, x, y, width, height);
    }
}

#[tauri::command]
pub fn capture_pin(app: AppHandle, id: String) -> Result<(), String> {
    let record = library::get(&app, &id).ok_or("No existe esa captura")?;
    open_pin(&app, &record);
    Ok(())
}

pub fn unlock_pins(app: &AppHandle) {
    for (label, window) in app.webview_windows() {
        if label.starts_with(PIN_PREFIX) {
            let _ = window.set_ignore_cursor_events(false);
        }
    }
    let _ = app.emit("pins-unlocked", ());
}

// ── Editor ──

// A regular window (taskbar, resizable, not on top), one per capture; its page draws its own title bar.
pub fn open_editor(app: &AppHandle, record: &CaptureRecord) {
    let label = format!("{EDITOR_PREFIX}{}", record.id);
    if let Some(window) = app.get_webview_window(&label) {
        let _ = window.unminimize();
        let _ = window.set_focus();
        return;
    }
    let _ = WebviewWindowBuilder::new(app, &label, WebviewUrl::App("index.html".into()))
        .title(format!("Captura - {}", record.name))
        .decorations(false)
        .inner_size(EDITOR_SIZE.0, EDITOR_SIZE.1)
        .min_inner_size(EDITOR_MIN_SIZE.0, EDITOR_MIN_SIZE.1)
        .center()
        .visible(false)
        .build();
}

pub fn close_editor(app: &AppHandle, id: &str) {
    if let Some(window) = app.get_webview_window(&format!("{EDITOR_PREFIX}{id}")) {
        let _ = window.destroy();
    }
}

// ── Recording ──

// Keeps a window out of every screen capture (Windows 10 2004+), so the controls and the area's outline never end up in
// the video.
#[cfg(windows)]
fn exclude_from_capture(window: &WebviewWindow) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{SetWindowDisplayAffinity, WDA_EXCLUDEFROMCAPTURE};
    if let Ok(handle) = window.hwnd() {
        unsafe {
            let _ = SetWindowDisplayAffinity(HWND(handle.0), WDA_EXCLUDEFROMCAPTURE);
        }
    }
}

fn display_containing(app: &AppHandle, bounds: (i32, i32, u32, u32)) -> Option<Display> {
    let center = (bounds.0 as f64 + bounds.2 as f64 / 2.0, bounds.1 as f64 + bounds.3 as f64 / 2.0);
    let monitor = app.monitor_from_point(center.0, center.1).ok().flatten().or_else(|| app.primary_monitor().ok().flatten())?;
    let area = monitor.work_area();
    Some(Display { x: area.position.x, y: area.position.y, width: area.size.width, height: area.size.height, scale: monitor.scale_factor() })
}

pub fn open_recording_controls(app: &AppHandle, bounds: (i32, i32, u32, u32)) {
    let Some(display) = display_containing(app, bounds) else { return };
    let (width, height) = ((RECORDING_CONTROLS_SIZE.0 * display.scale) as u32, (RECORDING_CONTROLS_SIZE.1 * display.scale) as u32);
    let x = display.x + (display.width as i32 - width as i32) / 2;
    let y = display.y + display.height as i32 - height as i32 - (RECORDING_CONTROLS_GAP * display.scale) as i32;
    if let Ok(window) = surface(app, RECORDING_CONTROLS).focused(false).build() {
        #[cfg(windows)]
        exclude_from_capture(&window);
        place(&window, x, y, width, height);
    }
}

pub fn open_recording_area(app: &AppHandle, bounds: (i32, i32, u32, u32)) {
    let scale = display_containing(app, bounds).map(|display| display.scale).unwrap_or(1.0);
    let outset = (RECORDING_AREA_OUTSET * scale) as i32;
    if let Ok(window) = surface(app, RECORDING_AREA).focused(false).build() {
        #[cfg(windows)]
        exclude_from_capture(&window);
        let _ = window.set_ignore_cursor_events(true);
        place(&window, bounds.0 - outset, bounds.1 - outset, bounds.2 + outset as u32 * 2, bounds.3 + outset as u32 * 2);
        let _ = window.show();
    }
}

pub fn open_camera(app: &AppHandle) {
    if app.get_webview_window(CAMERA).is_some() {
        return;
    }
    let Some(display) = display_at_cursor(app) else { return };
    let side = (CAMERA_SIDE * display.scale) as u32;
    let margin = (CAMERA_MARGIN * display.scale) as i32;
    if let Ok(window) = surface(app, CAMERA).focused(false).build() {
        place(&window, display.x + margin, display.y + display.height as i32 - side as i32 - margin, side, side);
    }
}

pub fn close_camera(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(CAMERA) {
        let _ = window.destroy();
    }
}

pub fn close_recording_surfaces(app: &AppHandle) {
    for label in [RECORDING_CONTROLS, RECORDING_AREA, CAMERA] {
        if let Some(window) = app.get_webview_window(label) {
            let _ = window.destroy();
        }
    }
}

#[tauri::command]
pub async fn set_camera_preview(app: AppHandle, is_on: bool) {
    if is_on {
        open_camera(&app);
    } else {
        close_camera(&app);
    }
}

// ── Base ──

pub fn open_dashboard(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(DASHBOARD) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        return;
    }
    let _ = WebviewWindowBuilder::new(app, DASHBOARD, WebviewUrl::App("index.html".into()))
        .title("Captura - Base")
        .decorations(false)
        .inner_size(DASHBOARD_SIZE.0, DASHBOARD_SIZE.1)
        .min_inner_size(DASHBOARD_MIN_SIZE.0, DASHBOARD_MIN_SIZE.1)
        .center()
        .visible(false)
        .build();
}

#[tauri::command]
pub async fn dashboard_open(app: AppHandle) {
    open_dashboard(&app);
}

// ── Scrolling capture ──

// Beside the area being scrolled (right if there's room, else left), and kept out of the frames it stitches.
pub fn open_scroll_preview(app: &AppHandle, bounds: (i32, i32, u32, u32)) {
    let Some(display) = display_containing(app, bounds) else { return };
    let width = (SCROLL_PREVIEW_WIDTH * display.scale) as i32;
    let height = ((bounds.3 as f64 / display.scale).clamp(SCROLL_PREVIEW_MIN_HEIGHT, SCROLL_PREVIEW_MAX_HEIGHT) * display.scale) as i32;
    let gap = (SCROLL_PREVIEW_GAP * display.scale) as i32;
    let right_x = bounds.0 + bounds.2 as i32 + gap;
    let x = if right_x + width <= display.x + display.width as i32 { right_x } else { (bounds.0 - gap - width).max(display.x) };
    let y = bounds.1.clamp(display.y, display.y + display.height as i32 - height);
    // Sin tomar el foco: mientras captura con scroll sigues escribiendo y usando la ventana de abajo (Esc/Enter de la
    // vista previa funcionan al hacerle clic; sus botones, siempre).
    if let Ok(window) = surface(app, SCROLL_PREVIEW).focused(false).build() {
        #[cfg(windows)]
        exclude_from_capture(&window);
        place(&window, x, y, width as u32, height as u32);
    }
}

pub fn close_scroll_preview(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(SCROLL_PREVIEW) {
        let _ = window.destroy();
    }
}
