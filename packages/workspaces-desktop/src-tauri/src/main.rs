// No console window behind the app in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod capture;

use std::net::{SocketAddr, TcpStream};
use std::os::windows::process::CommandExt;
use std::process::{Child, Command, Stdio};
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};
use std::thread;
use std::time::{Duration, Instant};

use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::webview::NewWindowResponse;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, RunEvent, Url, UserAttentionType, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Window, WindowEvent};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

// Workspaces runs its backend (Claude Agent SDK) one of two ways, chosen in Ajustes (backend_mode_set):
// - Windows (the default when the setup installed it): the Node, backend and built UI next to this exe, on LOCAL_PORT,
//   one server that also serves the page. No WSL needed.
// - WSL: the backend and the Vite UI of the repo in Ubuntu, on 4360 and 5180.
// Whatever isn't running when the app opens, the app starts, and stops again on quit.
const LOCAL_PORT: u16 = 4370;
const MODE_FILE: &str = "backend-mode.txt";
const WSL_DISTRO: &str = "Ubuntu";
const PACKAGES_DIR: &str = "$HOME/root/personal/react-scan/packages";
// fnm's default Node and pnpm, so the servers start without loading the interactive shell.
const WSL_PATH: &str = "$HOME/.fnm/aliases/default/bin:$HOME/.local/share/pnpm:/usr/local/bin:/usr/bin:/bin";
const UI_URL: &str = "http://localhost:5180";
const TOGGLE_SHORTCUT: &str = "ctrl+alt+w";
const PORT_PROBE_TIMEOUT: Duration = Duration::from_millis(400);
const PORT_POLL_INTERVAL: Duration = Duration::from_millis(500);
const STARTUP_TIMEOUT: Duration = Duration::from_secs(120);
// A server that stays down this long while the app runs is started again (long enough not to race a restart in
// progress: kill, then start).
const RESTART_GRACE: Duration = Duration::from_secs(12);
const WATCH_INTERVAL: Duration = Duration::from_secs(3);
// Restarts in a row of a server that never came back before the app stops trying (and stops calling wsl.exe).
const MAX_RESTARTS: u32 = 3;
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

struct Service {
    name: &'static str,
    port: u16,
    package: &'static str,
}

const WSL_SERVICES: [Service; 2] = [
    Service { name: "backend", port: 4360, package: "workspaces" },
    Service { name: "ui", port: 5180, package: "workspaces-next" },
];
const LOCAL_SERVICES: [Service; 1] = [Service { name: "backend", port: LOCAL_PORT, package: "workspaces" }];

#[derive(Clone, Copy, PartialEq)]
enum Mode {
    Windows,
    Wsl,
}

static MODE: OnceLock<Mode> = OnceLock::new();

fn mode() -> Mode {
    *MODE.get().unwrap_or(&Mode::Wsl)
}

// The folder with runtime\node.exe, backend\ and app\ that the setup puts next to the exe, if it's there.
fn bundle_dir() -> Option<PathBuf> {
    let dir = std::env::current_exe().ok()?.parent()?.to_path_buf();
    (dir.join("runtime").join("node.exe").exists() && dir.join("backend").join("server.mjs").exists()).then_some(dir)
}

fn mode_file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|dir| dir.join(MODE_FILE))
}

// The chosen mode; without a choice, Windows when the bundle is there. Windows without the bundle falls back to WSL.
fn read_mode(app: &AppHandle) -> Mode {
    let chosen = mode_file(app).and_then(|file| std::fs::read_to_string(file).ok()).unwrap_or_default();
    match chosen.trim() {
        "wsl" => Mode::Wsl,
        _ if bundle_dir().is_some() => Mode::Windows,
        _ => Mode::Wsl,
    }
}

fn services() -> &'static [Service] {
    match mode() {
        Mode::Windows => &LOCAL_SERVICES,
        Mode::Wsl => &WSL_SERVICES,
    }
}

fn ui_url() -> String {
    match mode() {
        Mode::Windows => format!("http://localhost:{LOCAL_PORT}"),
        Mode::Wsl => UI_URL.to_string(),
    }
}

// The wsl.exe processes of the servers this app started (never the ones that were already up).
struct StartedServices(Mutex<Vec<(&'static str, Child)>>);

fn is_up(port: u16) -> bool {
    TcpStream::connect_timeout(&SocketAddr::from(([127, 0, 0, 1], port)), PORT_PROBE_TIMEOUT).is_ok()
}

// Whether WSL is there with its Ubuntu, read from the registry: calling wsl.exe on a PC without it pops up an empty
// Windows error box (and the watchdog would pop one up again on every retry).
fn wsl_ready() -> bool {
    let system32 = std::env::var("SystemRoot").unwrap_or_else(|_| r"C:\Windows".into()) + r"\System32\wsl.exe";
    if !std::path::Path::new(&system32).exists() {
        return false;
    }
    let Ok(lxss) = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER).open_subkey(r"Software\Microsoft\Windows\CurrentVersion\Lxss") else {
        return false;
    };
    lxss.enum_keys().flatten().any(|id| {
        lxss.open_subkey(&id)
            .and_then(|distro| distro.get_value::<String, _>("DistributionName"))
            .is_ok_and(|name| name.eq_ignore_ascii_case(WSL_DISTRO))
    })
}

// Tells the loading page (ui/index.html) what went wrong, by its URL's fragment.
fn show_problem(handle: &AppHandle, problem: &str) {
    if let Some(window) = handle.get_webview_window("main") {
        if let Ok(mut url) = window.url() {
            url.set_fragment(Some(problem));
            let _ = window.navigate(url);
        }
    }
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

// The backend on Windows: the bundled Node runs it, serving the built UI too. Its log goes to %TEMP%.
fn start_local() -> Option<Child> {
    let dir = bundle_dir()?;
    let runtime = dir.join("runtime");
    let log = std::fs::File::create(std::env::temp_dir().join("workspaces-backend.log")).ok()?;
    // The bundled Node first on the PATH, for what the backend runs with `node` / `npx`.
    let path = format!("{};{}", runtime.display(), std::env::var("PATH").unwrap_or_default());
    Command::new(runtime.join("node.exe"))
        .arg("server.mjs")
        .current_dir(dir.join("backend"))
        .env("LENS_WORKSPACES_PORT", LOCAL_PORT.to_string())
        .env("LENS_WORKSPACES_APP_DIR", dir.join("app"))
        .env("PATH", path)
        .stdin(Stdio::null())
        .stdout(log.try_clone().ok()?)
        .stderr(log)
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .ok()
}

// `setsid` gives the server its own process group (its pid is `$!`), so quitting can stop pnpm and everything it
// spawned; `wait` keeps wsl.exe alive while it runs.
fn start(service: &Service) -> Option<Child> {
    if mode() == Mode::Windows {
        return start_local();
    }
    let script = format!(
        "export PATH=\"{WSL_PATH}\"; cd \"{PACKAGES_DIR}/{package}\" && setsid pnpm dev > /tmp/workspaces-desktop-{name}.log 2>&1 & echo $! > {pid}; wait",
        package = service.package,
        name = service.name,
        pid = pid_file(service.name),
    );
    wsl(&script).spawn().ok()
}

// Stops the servers an app started, this one or the one before an update (the setup closes only the exe, so the
// servers keep running across it and this app adopts them): their pid files say which.
fn stop_started(app: &AppHandle) {
    let started = std::mem::take(&mut *app.state::<StartedServices>().0.lock().unwrap());
    if mode() == Mode::Windows {
        // The backend and what it started (Claude's processes, terminals).
        for (_, child) in started {
            let _ = Command::new("taskkill.exe")
                .args(["/PID", &child.id().to_string(), "/T", "/F"])
                .creation_flags(CREATE_NO_WINDOW)
                .status();
        }
        return;
    }
    let script = WSL_SERVICES
        .iter()
        .map(|service| {
            let pid = pid_file(service.name);
            format!("[ -f {pid} ] && kill -TERM -- -$(cat {pid}) 2>/dev/null; rm -f {pid}")
        })
        .collect::<Vec<_>>()
        .join("; ");
    let _ = wsl(&script).status();
    for (_, mut child) in started {
        let _ = child.kill();
    }
}

// Keeps the servers up while the app runs: one that went down (a crash, killed from outside) comes back on its own,
// and when the UI comes back the window loads it again.
fn watch_services(handle: AppHandle) {
    let services = services();
    let mut down_since: Vec<Option<Instant>> = vec![None; services.len()];
    let mut restarted_at: Vec<Option<Instant>> = vec![None; services.len()];
    let mut restarts: Vec<u32> = vec![0; services.len()];
    // The server whose coming back means the page has to load again (on Windows the backend serves it).
    let page_service = if mode() == Mode::Windows { "backend" } else { "ui" };
    let mut reload_ui = false;
    loop {
        thread::sleep(WATCH_INTERVAL);
        for (i, service) in services.iter().enumerate() {
            if is_up(service.port) {
                down_since[i] = None;
                restarts[i] = 0;
                if reload_ui && service.name == page_service {
                    reload_ui = false;
                    if let (Some(window), Ok(url)) = (handle.get_webview_window("main"), ui_url().parse()) {
                        let _ = window.navigate(url);
                    }
                }
                continue;
            }
            if restarted_at[i].is_some_and(|at| at.elapsed() < STARTUP_TIMEOUT) {
                continue;
            }
            if down_since[i].get_or_insert_with(Instant::now).elapsed() < RESTART_GRACE || restarts[i] >= MAX_RESTARTS {
                continue;
            }
            restarts[i] += 1;
            if let Some(child) = start(service) {
                handle.state::<StartedServices>().0.lock().unwrap().push((service.name, child));
            }
            restarted_at[i] = Some(Instant::now());
            down_since[i] = None;
            reload_ui |= service.name == page_service;
        }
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
    matches!(url.host_str(), Some("localhost") | Some("127.0.0.1")) && matches!(url.port(), Some(5180) | Some(LOCAL_PORT))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct BackendModes {
    mode: &'static str,
    windows_available: bool,
    wsl_available: bool,
}

// Ajustes → General asks which backend runs and which ones this PC has.
#[tauri::command]
fn backend_mode_get() -> BackendModes {
    BackendModes {
        mode: if mode() == Mode::Windows { "windows" } else { "wsl" },
        windows_available: bundle_dir().is_some(),
        wsl_available: wsl_ready(),
    }
}

// Saves the choice and restarts the app on it (stopping the backend it ran).
#[tauri::command]
fn backend_mode_set(app: AppHandle, mode: String) -> Result<(), String> {
    let mode = match mode.as_str() {
        "windows" if bundle_dir().is_some() => "windows",
        "wsl" if wsl_ready() => "wsl",
        "windows" => return Err("Esta instalación no trae el backend para Windows".into()),
        _ => return Err("Este PC no tiene WSL con Ubuntu".into()),
    };
    let file = mode_file(&app).ok_or("No hay carpeta de configuración")?;
    if let Some(dir) = file.parent() {
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    std::fs::write(&file, mode).map_err(|e| e.to_string())?;
    stop_started(&app);
    app.restart();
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
            backend_mode_get,
            backend_mode_set,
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

            let _ = MODE.set(read_mode(&handle));
            thread::spawn(move || {
                if mode() == Mode::Wsl && !wsl_ready() {
                    // Give the loading page a moment to load before changing its fragment.
                    thread::sleep(Duration::from_millis(800));
                    show_problem(&handle, "sin-wsl");
                    return;
                }
                for service in services().iter().filter(|service| !is_up(service.port)) {
                    if let Some(child) = start(service) {
                        handle.state::<StartedServices>().0.lock().unwrap().push((service.name, child));
                    }
                }
                let started_at = Instant::now();
                while !services().iter().all(|service| is_up(service.port)) && started_at.elapsed() < STARTUP_TIMEOUT {
                    thread::sleep(PORT_POLL_INTERVAL);
                }
                if let (Some(window), Ok(url)) = (handle.get_webview_window("main"), ui_url().parse()) {
                    let _ = window.navigate(url);
                }
                watch_services(handle);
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
