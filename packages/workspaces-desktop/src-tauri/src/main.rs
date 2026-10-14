// No console window behind the app in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod capture;

use std::net::{SocketAddr, TcpStream};
use std::os::windows::process::CommandExt;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::webview::NewWindowResponse;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, RunEvent, Url, UserAttentionType, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Window, WindowEvent};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

// Workspaces lives in WSL: its backend (Claude Agent SDK, the repos) and its Vite UI. The window only shows the UI;
// whatever isn't running when the app opens, the app starts there, and stops again on quit.
const WSL_DISTRO: &str = "Ubuntu";
const PACKAGES_DIR: &str = "$HOME/root/personal/react-scan/packages";
// fnm's default Node and pnpm, so the servers start without loading the interactive shell.
const WSL_PATH: &str = "$HOME/.fnm/aliases/default/bin:$HOME/.local/share/pnpm:/usr/local/bin:/usr/bin:/bin";
const UI_URL: &str = "http://localhost:5180";
const TOGGLE_SHORTCUT: &str = "ctrl+alt+w";
const PORT_PROBE_TIMEOUT: Duration = Duration::from_millis(400);
const PORT_POLL_INTERVAL: Duration = Duration::from_millis(500);
const STARTUP_TIMEOUT: Duration = Duration::from_secs(120);
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

struct Service {
    name: &'static str,
    port: u16,
    package: &'static str,
}

const SERVICES: [Service; 2] = [
    Service { name: "backend", port: 4360, package: "workspaces" },
    Service { name: "ui", port: 5180, package: "workspaces-next" },
];

// The wsl.exe processes of the servers this app started (never the ones that were already up).
struct StartedServices(Mutex<Vec<(&'static str, Child)>>);

fn is_up(port: u16) -> bool {
    TcpStream::connect_timeout(&SocketAddr::from(([127, 0, 0, 1], port)), PORT_PROBE_TIMEOUT).is_ok()
}

fn pid_file(name: &str) -> String {
    format!("/tmp/workspaces-desktop-{name}.pid")
}

fn wsl(script: &str) -> Command {
    let mut command = Command::new("wsl.exe");
    command
        .args(["-d", WSL_DISTRO, "-e", "bash", "-c", script])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(CREATE_NO_WINDOW);
    command
}

// `setsid` gives the server its own process group (its pid is `$!`), so quitting can stop pnpm and everything it
// spawned; `wait` keeps wsl.exe alive while it runs.
fn start(service: &Service) -> Option<Child> {
    let script = format!(
        "export PATH=\"{WSL_PATH}\"; cd \"{PACKAGES_DIR}/{package}\" && setsid pnpm dev > /tmp/workspaces-desktop-{name}.log 2>&1 & echo $! > {pid}; wait",
        package = service.package,
        name = service.name,
        pid = pid_file(service.name),
    );
    wsl(&script).spawn().ok()
}

fn stop_started(app: &AppHandle) {
    let started = std::mem::take(&mut *app.state::<StartedServices>().0.lock().unwrap());
    for (name, mut child) in started {
        let pid = pid_file(name);
        let _ = wsl(&format!("[ -f {pid} ] && kill -TERM -- -$(cat {pid}) 2>/dev/null; rm -f {pid}")).status();
        let _ = child.kill();
    }
}

fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn toggle_main(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else { return };
    let is_in_front = window.is_visible().unwrap_or(false) && window.is_focused().unwrap_or(false) && !window.is_minimized().unwrap_or(false);
    if is_in_front {
        let _ = window.hide();
    } else {
        show_main(app);
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct WindowState {
    is_maximized: bool,
    is_full_screen: bool,
    is_focused: bool,
}

fn window_state(window: &Window) -> WindowState {
    WindowState {
        is_maximized: window.is_maximized().unwrap_or(false),
        is_full_screen: window.is_fullscreen().unwrap_or(false),
        is_focused: window.is_focused().unwrap_or(false),
    }
}

// What Workspaces reports when Claude is waiting on you (components/island/tab-favicon.tsx in workspaces-next).
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Attention {
    count: u32,
    is_urgent: bool,
}

// The commands behind window.workspacesDesktop (src/bridge.js), the bridge that lets Workspaces be its own title bar.
#[tauri::command]
fn window_minimize(window: WebviewWindow) {
    let _ = window.minimize();
}

#[tauri::command]
fn window_toggle_maximize(window: WebviewWindow) {
    let _ = if window.is_maximized().unwrap_or(false) { window.unmaximize() } else { window.maximize() };
}

#[tauri::command]
fn window_start_dragging(window: WebviewWindow) {
    let _ = window.start_dragging();
}

// Like the native close: the window goes to the tray and the runs keep going.
#[tauri::command]
fn window_close(window: WebviewWindow) {
    let _ = window.hide();
}

#[tauri::command]
fn window_quit(app: AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn window_show(app: AppHandle) {
    show_main(&app);
}

#[tauri::command]
fn open_external(url: String) {
    if let Ok(url) = url.parse::<Url>() {
        if matches!(url.scheme(), "http" | "https") {
            open_outside(&url);
        }
    }
}

#[tauri::command]
fn window_get_state(window: WebviewWindow) -> WindowState {
    window_state(&window.as_ref().window())
}

// The tray's tooltip carries the count, and the taskbar button flashes while Claude waits and the window isn't in front.
#[tauri::command]
fn window_attention(app: AppHandle, window: WebviewWindow, attention: Attention) {
    if let Some(tray) = app.tray_by_id("main") {
        let tooltip = if attention.count > 0 { format!("Workspaces · {} esperando", attention.count) } else { "Workspaces".into() };
        let _ = tray.set_tooltip(Some(tooltip));
    }
    let is_in_front = window.is_focused().unwrap_or(false) && !window.is_minimized().unwrap_or(false);
    let request = (attention.is_urgent && !is_in_front).then_some(UserAttentionType::Informational);
    let _ = window.request_user_attention(request);
}

fn is_workspaces(url: &Url) -> bool {
    matches!(url.host_str(), Some("localhost") | Some("127.0.0.1")) && url.port() == Some(5180)
}

fn is_app_page(url: &Url) -> bool {
    url.scheme() == "tauri" || url.host_str() == Some("tauri.localhost")
}

fn open_outside(url: &Url) {
    let _ = tauri_plugin_opener::open_url(url.as_str(), None::<&str>);
}

fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "Mostrar Workspaces", true, None::<&str>)?;
    let edit_latest = MenuItem::with_id(app, "edit-latest", "Editar la última captura", true, None::<&str>)?;
    let edit_each = CheckMenuItem::with_id(app, "edit-each", "Mostrar cada captura", true, capture::is_editing_captures(app), None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Salir", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(app, &[&show, &separator, &edit_latest, &edit_each, &PredefinedMenuItem::separator(app)?, &quit])?;
    TrayIconBuilder::with_id("main")
        .icon(app.default_window_icon().cloned().expect("app icon"))
        .tooltip("Workspaces")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| match event.id.as_ref() {
            "show" => show_main(app),
            "edit-latest" => {
                if let Some(latest) = capture::latest_screenshot() {
                    capture::open_editor(app, latest);
                }
            }
            "edit-each" => capture::set_editing_captures(app, edit_each.is_checked().unwrap_or(true)),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                show_main(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}

fn main() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| show_main(app)))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state == ShortcutState::Pressed {
                        toggle_main(app);
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            window_minimize,
            window_toggle_maximize,
            window_start_dragging,
            window_close,
            window_quit,
            window_show,
            window_get_state,
            window_attention,
            open_external,
            capture::capture_image,
            capture::capture_copy,
            capture::capture_save,
            capture::capture_close,
            capture::quick_take,
            capture::quick_layout,
            capture::quick_copy,
            capture::quick_save,
            capture::quick_edit,
            capture::quick_dismiss,
        ])
        .manage(capture::Editors::default())
        .manage(capture::QuickCards::default())
        .manage(StartedServices(Mutex::new(Vec::new())))
        .setup(|app| {
            let handle = app.handle().clone();
            build_tray(&handle)?;
            capture::watch_screenshots(handle.clone());
            // Another app may own the shortcut; Workspaces still works without it.
            let _ = handle.global_shortcut().register(TOGGLE_SHORTCUT);

            // Inside the window only Workspaces itself navigates; any other link (a project page, docs) opens in
            // the default browser, and so do window.open / target=_blank.
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Workspaces")
                .inner_size(1440.0, 920.0)
                .min_inner_size(900.0, 600.0)
                // No native frame: Workspaces draws the window controls and drag regions (src/bridge.js).
                .decorations(false)
                .shadow(true)
                .initialization_script(include_str!("bridge.js"))
                .on_navigation(|url| {
                    if is_app_page(url) || is_workspaces(url) {
                        return true;
                    }
                    open_outside(url);
                    false
                })
                .on_new_window(|url, _features| {
                    open_outside(&url);
                    NewWindowResponse::Deny
                })
                .build()?;

            thread::spawn(move || {
                for service in SERVICES.iter().filter(|service| !is_up(service.port)) {
                    if let Some(child) = start(service) {
                        handle.state::<StartedServices>().0.lock().unwrap().push((service.name, child));
                    }
                }
                let started_at = Instant::now();
                while !SERVICES.iter().all(|service| is_up(service.port)) && started_at.elapsed() < STARTUP_TIMEOUT {
                    thread::sleep(PORT_POLL_INTERVAL);
                }
                if let (Some(window), Ok(url)) = (handle.get_webview_window("main"), UI_URL.parse()) {
                    let _ = window.navigate(url);
                }
            });
            Ok(())
        })
        // Closing the window keeps Workspaces in the tray (runs keep going); "Salir" in the tray quits. Capture editors
        // close for real.
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } if window.label() == "main" => {
                let _ = window.hide();
                api.prevent_close();
            }
            // Workspaces swaps maximize for restore and dims the controls while the window is in the background.
            WindowEvent::Resized(_) | WindowEvent::Focused(_) if window.label() == "main" => {
                let _ = window.emit("window-state", window_state(window));
            }
            _ => {}
        })
        .build(tauri::generate_context!())
        .expect("error while building Workspaces");

    app.run(|app, event| {
        if let RunEvent::Exit = event {
            stop_started(app);
        }
    });
}
