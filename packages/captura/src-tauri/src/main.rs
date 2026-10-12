// No console window behind the app in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod audio_recorder;
mod cloud;
mod compose_video;
mod cursor_tracker;
mod editor;
mod file_clipboard;
mod indexer;
mod intelligence;
mod library;
mod ocr;
mod recording;
mod recording_clock;
mod screen_recorder;
mod scroll_capture;
mod session;
mod settings;
mod surfaces;
mod web_capture;

use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;

use tauri::http::{Request, Response};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, RunEvent, WindowEvent};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use tauri_plugin_opener::OpenerExt;

// Shotbase's defaults (docs/referencia-shotbase-detalles.md §1.2) with ⌘ as Ctrl. Its ⇧⌘V and ⌥⌘O would take
// Ctrl+Shift+V (paste as plain text) and nothing else, so the tray and "edit latest" use Ctrl+Alt instead.
const HOTKEYS: [(&str, &str); 8] = [
    ("ctrl+shift+5", "new"),
    ("ctrl+shift+4", "area"),
    ("ctrl+shift+3", "display"),
    ("ctrl+shift+6", "window"),
    ("ctrl+shift+2", "text"),
    ("ctrl+alt+v", "tray"),
    ("ctrl+alt+o", "latest"),
    ("ctrl+alt+d", "base"),
];

fn act(app: &AppHandle, action: &str) {
    match action {
        "new" => session::start_in_background(app, None),
        "record" | "screenshot" => {
            let mut current = settings::load(app);
            current.mode = action.into();
            settings::save(app, &current);
            session::start_in_background(app, None);
        }
        "area" | "display" | "window" | "text" => session::start_in_background(app, Some(action)),
        "previous" => session::capture_previous_area(app),
        "tray" => {
            let app = app.clone();
            std::thread::spawn(move || surfaces::toggle_tray(&app));
        }
        "latest" => {
            if let Some(record) = library::latest(app) {
                let app = app.clone();
                std::thread::spawn(move || editor::open_in_editor(&app, &record));
            }
        }
        "folder" => {
            let folder = settings::captures_folder(app, &settings::load(app));
            let _ = std::fs::create_dir_all(&folder);
            let _ = app.opener().open_path(folder.to_string_lossy(), None::<&str>);
        }
        "unlock" => surfaces::unlock_pins(app),
        "base" => {
            let app = app.clone();
            std::thread::spawn(move || surfaces::open_dashboard(&app));
        }
        "quit" => app.exit(0),
        _ => {}
    }
}

fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let item = |id: &str, text: &str, accelerator: Option<&str>| MenuItem::with_id(app, id, text, true, accelerator);
    let menu = Menu::with_items(
        app,
        &[
            &item("new", "Nueva captura", Some("Ctrl+Shift+5"))?,
            &item("screenshot", "Capturar imagen", None)?,
            &item("record", "Grabar pantalla", None)?,
            &PredefinedMenuItem::separator(app)?,
            &item("area", "Capturar área", Some("Ctrl+Shift+4"))?,
            &item("display", "Capturar pantalla", Some("Ctrl+Shift+3"))?,
            &item("window", "Capturar ventana", Some("Ctrl+Shift+6"))?,
            &item("text", "Capturar texto", Some("Ctrl+Shift+2"))?,
            &item("previous", "Capturar área anterior", None)?,
            &PredefinedMenuItem::separator(app)?,
            &item("base", "Abrir Base", Some("Ctrl+Alt+D"))?,
            &item("tray", "Bandeja de capturas", Some("Ctrl+Alt+V"))?,
            &item("latest", "Editar la última captura", Some("Ctrl+Alt+O"))?,
            &item("folder", "Abrir carpeta de capturas", None)?,
            &item("unlock", "Desbloquear capturas fijadas", None)?,
            &PredefinedMenuItem::separator(app)?,
            &item("quit", "Salir", None)?,
        ],
    )?;
    let mut tray = TrayIconBuilder::with_id("captura")
        .tooltip("Captura")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| act(app, event.id().as_ref()))
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                act(tray.app_handle(), "new");
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

fn register_hotkeys(app: &AppHandle) {
    for (keys, action) in HOTKEYS {
        let registered = app.global_shortcut().on_shortcut(keys, move |app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                act(app, action);
            }
        });
        if let Err(error) = registered {
            eprintln!("captura: no se pudo registrar {keys}: {error}");
        }
    }
}

// captura://frame/<display> is a frozen display's still; captura://capture/<id> is a saved capture's file, and
// captura://original/<id> the pixels it had before the editor touched it. Files answer byte ranges, which is how the
// webview plays and seeks a video.
const MAX_RANGE_BYTES: u64 = 4 * 1024 * 1024;

fn content_type(path: &Path) -> &'static str {
    match path.extension().and_then(|extension| extension.to_str()) {
        Some("mp4") => "video/mp4",
        Some("jpg" | "jpeg") => "image/jpeg",
        _ => "image/png",
    }
}

fn requested_range(request: &Request<Vec<u8>>, total: u64) -> Option<(u64, u64)> {
    let header = request.headers().get("range")?.to_str().ok()?;
    let (start, end) = header.strip_prefix("bytes=")?.split_once('-')?;
    let start: u64 = start.parse().ok()?;
    let end = end.parse().unwrap_or(total - 1).min(start + MAX_RANGE_BYTES - 1).min(total - 1);
    (start <= end).then_some((start, end))
}

fn serve_file(request: &Request<Vec<u8>>, path: &Path) -> Option<Response<Vec<u8>>> {
    let mut file = File::open(path).ok()?;
    let total = file.metadata().ok()?.len();
    let builder = Response::builder()
        .header("Access-Control-Allow-Origin", "*")
        .header("Access-Control-Expose-Headers", "Content-Range, Content-Length, Accept-Ranges")
        .header("Content-Type", content_type(path))
        .header("Accept-Ranges", "bytes")
        .header("Cache-Control", "no-store");
    if total > 0 {
        if let Some((start, end)) = requested_range(request, total) {
            let mut bytes = vec![0; (end - start + 1) as usize];
            file.seek(SeekFrom::Start(start)).ok()?;
            file.read_exact(&mut bytes).ok()?;
            return builder.status(206).header("Content-Range", format!("bytes {start}-{end}/{total}")).body(bytes).ok();
        }
    }
    let mut bytes = Vec::with_capacity(total as usize);
    file.read_to_end(&mut bytes).ok()?;
    builder.body(bytes).ok()
}

fn serve(app: &AppHandle, request: &Request<Vec<u8>>) -> Response<Vec<u8>> {
    // The video decoder fetches byte ranges from another origin, which the webview checks first.
    if request.method() == tauri::http::Method::OPTIONS {
        return Response::builder()
            .status(204)
            .header("Access-Control-Allow-Origin", "*")
            .header("Access-Control-Allow-Headers", "*")
            .header("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
            .body(Vec::new())
            .unwrap();
    }
    let response = match request.uri().path().trim_start_matches('/').split_once('/') {
        Some(("frame", index)) => index.parse().ok().and_then(|index| session::frame_png(app, index)).and_then(|bytes| {
            Response::builder().header("Access-Control-Allow-Origin", "*").header("Content-Type", "image/png").body(bytes).ok()
        }),
        Some(("capture", id)) => library::get(app, id).and_then(|record| serve_file(request, Path::new(&record.path))),
        Some(("scroll-preview", _)) => scroll_capture::preview(app).and_then(|bytes| {
            Response::builder().header("Access-Control-Allow-Origin", "*").header("Content-Type", "image/png").body(bytes).ok()
        }),
        Some(("original", id)) => library::get(app, id).and_then(|record| library::original_file(app, &record)).and_then(|path| serve_file(request, &path)),
        _ => None,
    };
    response.unwrap_or_else(|| Response::builder().status(404).header("Access-Control-Allow-Origin", "*").body(Vec::new()).unwrap())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| act(app, "base")))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_drag::init())
        .manage(session::Captures::default())
        .manage(library::Library::default())
        .manage(surfaces::BarAnchor::default())
        .manage(recording::Recordings::default())
        .manage(library::Folders::default())
        .manage(scroll_capture::ScrollCaptures::default())
        .manage(indexer::Indexer::default())
        .manage(intelligence::Intelligence::default())
        .register_asynchronous_uri_scheme_protocol("captura", |context, request, responder| {
            let app = context.app_handle().clone();
            std::thread::spawn(move || responder.respond(serve(&app, &request)));
        })
        .invoke_handler(tauri::generate_handler![
            settings::get_settings,
            settings::set_settings,
            settings::pick_save_folder,
            session::get_session,
            session::set_method,
            session::set_timer,
            session::cancel_capture,
            session::countdown_seconds,
            session::capture_area,
            session::capture_display,
            session::capture_window,
            session::capture_text,
            session::set_mode,
            session::start_recording,
            session::start_scroll_capture,
            session::capture_webpage,
            scroll_capture::scroll_capture_finish,
            scroll_capture::scroll_capture_cancel,
            scroll_capture::scroll_capture_set_auto,
            recording::recording_state,
            recording::recording_toggle_pause,
            recording::recording_stop,
            recording::recording_restart,
            recording::recording_cancel,
            surfaces::set_camera_preview,
            surfaces::bar_resize,
            surfaces::quick_layout,
            surfaces::tray_close,
            surfaces::tray_toggle,
            surfaces::capture_pin,
            library::capture_get,
            library::list_tray,
            library::list_library,
            library::capture_update,
            library::capture_move,
            library::capture_rename,
            library::list_folders,
            library::folder_save,
            library::folder_delete,
            indexer::capture_regenerate_summary,
            intelligence::intelligence_status,
            intelligence::intelligence_download,
            intelligence::intelligence_cancel,
            intelligence::intelligence_delete,
            surfaces::dashboard_open,
            cloud::account_status,
            cloud::account_server_config,
            cloud::account_login,
            cloud::account_signup,
            cloud::account_logout,
            cloud::account_change_password,
            cloud::share_create,
            cloud::share_update,
            cloud::share_stop,
            cloud::share_list,
            library::capture_copy,
            library::capture_save_as,
            library::capture_open,
            library::capture_reveal,
            library::open_page,
            library::capture_delete,
            library::capture_set_in_tray,
            library::clear_tray,
            editor::open_editor,
            editor::editor_load,
            editor::editor_save_document,
            editor::editor_save,
            editor::editor_copy,
            editor::editor_export,
            editor::motion_stage_video,
            editor::motion_finish,
        ])
        .setup(|app| {
            let handle = app.handle();
            library::load(handle);
            indexer::start(handle);
            surfaces::open_quick(handle);
            build_tray(handle)?;
            register_hotkeys(handle);
            let app = handle.clone();
            std::thread::spawn(move || surfaces::open_dashboard(&app));
            Ok(())
        })
        .on_window_event(|window, event| {
            let label = window.label();
            match event {
                WindowEvent::Focused(true) if label.starts_with(surfaces::OVERLAY_PREFIX) => surfaces::raise_bar(window.app_handle()),
                // The Capture Tray is a transient panel: clicking anywhere else puts it away.
                WindowEvent::Focused(false) if label == surfaces::TRAY => {
                    let app = window.app_handle().clone();
                    std::thread::spawn(move || surfaces::close_tray(&app));
                }
                _ => {}
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building Captura")
        .run(|app, event| match event {
            // A tray app: closing its last window doesn't quit it, only "Salir" does.
            RunEvent::ExitRequested { code: None, api, .. } => api.prevent_exit(),
            RunEvent::Exit => intelligence::stop_server(app),
            _ => {}
        });
}
