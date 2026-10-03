#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::collections::HashMap;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::os::unix::process::CommandExt;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use base64::Engine;
use portable_pty::{native_pty_system, Child as PtyChild, CommandBuilder, MasterPty, PtySize};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, RunEvent, State};

// Dev servers stall while they compile; a short timeout made healthy projects look down for a moment.
const PORT_CHECK_TIMEOUT: Duration = Duration::from_millis(1500);

struct Service {
    id: &'static str,
    name: &'static str,
    port: u16,
    // Relative to the monorepo root; the command runs through a login shell so nvm's Node is on PATH.
    workdir: &'static str,
    command: &'static str,
}

const SERVICES: [Service; 5] = [
    Service {
        id: "agentation",
        name: "Agentation",
        port: 4747,
        workdir: ".",
        command: "npx -y agentation-mcp server",
    },
    Service {
        id: "lens",
        name: "Lens (playground y APIs)",
        port: 4330,
        workdir: "packages/lens",
        command: "pnpm dev",
    },
    Service {
        id: "mobile-lab",
        name: "Mobile lab",
        port: 4340,
        workdir: "packages/mobile-lab",
        command: "pnpm dev",
    },
    Service {
        id: "desktop-lab",
        name: "Desktop lab",
        port: 4341,
        workdir: "packages/desktop-lab",
        command: "pnpm dev",
    },
    Service {
        id: "workspaces",
        name: "Workspaces (sesiones de Claude)",
        port: 4360,
        workdir: "packages/workspaces",
        command: "node server.mjs",
    },
];

#[derive(Default)]
struct StartedChildren(Mutex<Vec<(String, Child)>>);

#[derive(Serialize)]
struct ServiceStatus {
    id: String,
    name: String,
    port: u16,
    is_running: bool,
    started_by_app: bool,
}

fn is_port_open(port: u16) -> bool {
    let address = SocketAddr::from(([127, 0, 0, 1], port));
    TcpStream::connect_timeout(&address, PORT_CHECK_TIMEOUT).is_ok()
}

fn repo_root() -> PathBuf {
    // src-tauri lives in packages/desktop, three levels under the monorepo root.
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../..")
        .canonicalize()
        .unwrap_or_else(|_| PathBuf::from("."))
}

fn node_path() -> String {
    let home = std::env::var("HOME").unwrap_or_default();
    let current = std::env::var("PATH").unwrap_or_default();
    format!("{home}/.nvm/versions/node/v24.21.0/bin:{home}/.local/share/pnpm:{current}")
}

fn start_service(service: &Service) -> Option<Child> {
    let log_path = std::env::temp_dir().join(format!("lens-desktop-{}.log", service.id));
    let log_file = std::fs::File::create(&log_path).ok()?;
    let error_file = log_file.try_clone().ok()?;
    Command::new("sh")
        .arg("-c")
        .arg(service.command)
        .current_dir(repo_root().join(service.workdir))
        .env("PATH", node_path())
        .stdin(Stdio::null())
        .stdout(Stdio::from(log_file))
        .stderr(Stdio::from(error_file))
        // Own process group, so stopping it also stops the pnpm/node processes the shell starts.
        .process_group(0)
        .spawn()
        .ok()
}

fn start_missing_services(children: &StartedChildren) {
    let mut started = children.0.lock().expect("children lock");
    for service in SERVICES.iter() {
        if is_port_open(service.port) || started.iter().any(|(id, _)| id == service.id) {
            continue;
        }
        if let Some(child) = start_service(service) {
            started.push((service.id.to_string(), child));
        }
    }
}

#[tauri::command(async)]
fn service_statuses(children: State<StartedChildren>) -> Vec<ServiceStatus> {
    let started = children.0.lock().expect("children lock");
    SERVICES
        .iter()
        .map(|service| ServiceStatus {
            id: service.id.to_string(),
            name: service.name.to_string(),
            port: service.port,
            is_running: is_port_open(service.port),
            started_by_app: started.iter().any(|(id, _)| id == service.id),
        })
        .collect()
}

#[tauri::command(async)]
fn start_services(children: State<StartedChildren>) {
    start_missing_services(&children);
}

// ---- Session proxies: each local project is framed through one (see session-proxy.mjs) ----

const SESSION_PROXY_PORT_OFFSET: u16 = 40000;
const SESSION_PROXY_START_ATTEMPTS: u32 = 30;

fn local_port(url: &str) -> Option<u16> {
    let rest = url.strip_prefix("http://localhost:").or_else(|| url.strip_prefix("http://127.0.0.1:"))?;
    rest.split(['/', '?', '#']).next()?.parse().ok()
}

#[tauri::command(async)]
fn session_proxy(url: String, children: State<StartedChildren>) -> String {
    let Some(proxy_port) = local_port(&url).and_then(|port| port.checked_add(SESSION_PROXY_PORT_OFFSET)) else {
        return url;
    };
    let proxy_url = format!("http://localhost:{proxy_port}");
    if is_port_open(proxy_port) {
        return proxy_url;
    }
    let script = repo_root().join("packages/desktop/session-proxy.mjs");
    let target = url.split(['?', '#']).next().unwrap_or(&url).trim_end_matches('/').to_string();
    let Ok(child) = Command::new("node")
        .arg(script)
        .arg(&target)
        .arg(proxy_port.to_string())
        .env("PATH", node_path())
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .process_group(0)
        .spawn()
    else {
        return url;
    };
    children.0.lock().expect("children lock").push((format!("proxy:{proxy_port}"), child));
    for _ in 0..SESSION_PROXY_START_ATTEMPTS {
        if is_port_open(proxy_port) {
            return proxy_url;
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    url
}

#[tauri::command(async)]
fn open_in_browser(url: String) -> Result<(), String> {
    if !(url.starts_with("http://localhost") || url.starts_with("http://127.0.0.1")) {
        return Err("Solo se abren direcciones locales".into());
    }
    Command::new("xdg-open")
        .arg(&url)
        .spawn()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

// ---- Projects: what the orchestrator can open (name, repo path and dev URL) ----

#[derive(Serialize, Deserialize, Clone)]
struct Project {
    nombre: String,
    ruta: String,
    url: String,
}

fn expand_home(path: &str) -> PathBuf {
    let home = std::env::var("HOME").unwrap_or_default();
    match path.strip_prefix("~") {
        Some(rest) => PathBuf::from(format!("{home}{rest}")),
        None => PathBuf::from(path),
    }
}

#[tauri::command(async)]
fn projects() -> Vec<Project> {
    let config_path = expand_home("~/.config/agentation/proyectos.json");
    std::fs::read_to_string(config_path)
        .ok()
        .and_then(|content| serde_json::from_str(&content).ok())
        .unwrap_or_default()
}

// Reachability is checked here instead of with fetch(): the webview blocks plain-http requests from the app's own origin.
#[tauri::command(async)]
fn urls_up(urls: Vec<String>) -> Vec<bool> {
    urls.iter()
        .map(|url| {
            let authority = url.split("//").nth(1).unwrap_or("").split('/').next().unwrap_or("");
            let (host, port) = match authority.rsplit_once(':') {
                Some((host, port)) => (host, port.parse().unwrap_or(80)),
                None => (authority, 80),
            };
            let host = if host == "localhost" { "127.0.0.1" } else { host };
            format!("{host}:{port}")
                .parse::<SocketAddr>()
                .map(|address| TcpStream::connect_timeout(&address, PORT_CHECK_TIMEOUT).is_ok())
                .unwrap_or(false)
        })
        .collect()
}

const AGENTATION_URL: &str = "http://localhost:4747";
// Commands that touch the network, disk or processes are `async`: a plain command runs on the window's main thread
// and freezes hovers and clicks while it waits. pty_write/pty_resize stay plain so keystrokes keep their order.
// The UI is served from http://localhost so the projects it frames (also on localhost) are the same site: their
// SameSite=Strict session cookies would never reach a page embedded in tauri://localhost, so logins would not stick.
const UI_PORT: u16 = 4350;

// Agentation rejects the tauri:// origin (CORS 403), so the UI reaches it through here.
#[tauri::command(async)]
fn agentation_request(method: String, path: String, body: Option<String>) -> Result<String, String> {
    let request = ureq::request(&method, &format!("{AGENTATION_URL}{path}"))
        .timeout(Duration::from_millis(PORT_CHECK_TIMEOUT.as_millis() as u64 * 2));
    let response = match body {
        Some(body) => request.set("Content-Type", "application/json").send_string(&body),
        None => request.call(),
    };
    response.map_err(|error| error.to_string())?.into_string().map_err(|error| error.to_string())
}

// ---- Terminals: a real pty per tab, so `claude` runs inside the app exactly like in a terminal ----

struct PtySession {
    writer: Box<dyn Write + Send>,
    master: Box<dyn MasterPty + Send>,
    child: Box<dyn PtyChild + Send + Sync>,
}

#[derive(Default)]
struct Ptys {
    sessions: Mutex<HashMap<u32, PtySession>>,
    next_id: AtomicU32,
}

#[derive(Serialize, Clone)]
struct PtyData {
    id: u32,
    data: String,
}

#[tauri::command(async)]
fn pty_spawn(
    app: AppHandle,
    ptys: State<Ptys>,
    cwd: String,
    command: Option<String>,
    cols: u16,
    rows: u16,
) -> Result<u32, String> {
    let pair = native_pty_system()
        .openpty(PtySize { rows, cols, pixel_width: 0, pixel_height: 0 })
        .map_err(|error| error.to_string())?;
    let shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/zsh".into());
    let mut builder = CommandBuilder::new(&shell);
    // An interactive login shell, so the user's PATH, nvm and aliases are there; a command runs and then leaves the shell open.
    match command {
        Some(command) => builder.args(["-lic", &format!("{command}; exec {shell} -li")]),
        None => builder.args(["-li"]),
    }
    builder.cwd(expand_home(&cwd));
    builder.env("TERM", "xterm-256color");
    builder.env("COLORTERM", "truecolor");
    let child = pair.slave.spawn_command(builder).map_err(|error| error.to_string())?;
    drop(pair.slave);
    let mut reader = pair.master.try_clone_reader().map_err(|error| error.to_string())?;
    let writer = pair.master.take_writer().map_err(|error| error.to_string())?;
    let id = ptys.next_id.fetch_add(1, Ordering::SeqCst) + 1;
    ptys.sessions
        .lock()
        .expect("pty lock")
        .insert(id, PtySession { writer, master: pair.master, child });

    std::thread::spawn(move || {
        let mut buffer = [0u8; 8192];
        loop {
            match reader.read(&mut buffer) {
                Ok(0) | Err(_) => break,
                Ok(read_bytes) => {
                    // Base64 keeps multi-byte characters intact when a read splits them.
                    let data = base64::engine::general_purpose::STANDARD.encode(&buffer[..read_bytes]);
                    let _ = app.emit("pty-data", PtyData { id, data });
                }
            }
        }
        let _ = app.emit("pty-exit", id);
    });
    Ok(id)
}

#[tauri::command]
fn pty_write(ptys: State<Ptys>, id: u32, data: String) -> Result<(), String> {
    let mut sessions = ptys.sessions.lock().expect("pty lock");
    let session = sessions.get_mut(&id).ok_or("terminal cerrada")?;
    session.writer.write_all(data.as_bytes()).map_err(|error| error.to_string())
}

#[tauri::command]
fn pty_resize(ptys: State<Ptys>, id: u32, cols: u16, rows: u16) -> Result<(), String> {
    let sessions = ptys.sessions.lock().expect("pty lock");
    let session = sessions.get(&id).ok_or("terminal cerrada")?;
    session
        .master
        .resize(PtySize { rows, cols, pixel_width: 0, pixel_height: 0 })
        .map_err(|error| error.to_string())
}

#[tauri::command(async)]
fn pty_kill(ptys: State<Ptys>, id: u32) {
    if let Some(mut session) = ptys.sessions.lock().expect("pty lock").remove(&id) {
        let _ = session.child.kill();
    }
}

fn kill_all_ptys(ptys: &Ptys) {
    for (_, mut session) in ptys.sessions.lock().expect("pty lock").drain() {
        let _ = session.child.kill();
    }
}

// Only what the app started is stopped: servers that were already running keep running.
fn stop_started_services(children: &StartedChildren) {
    let mut started = children.0.lock().expect("children lock");
    for (_, child) in started.iter_mut() {
        let _ = Command::new("kill")
            .arg("-TERM")
            .arg(format!("-{}", child.id()))
            .status();
        let _ = child.wait();
    }
    started.clear();
}

// The project's own page runs in an iframe of this window. WebKit treats it as third-party and would drop its
// session cookies, so logins would never stick; this is a local dev tool, so every cookie is accepted.
#[cfg(target_os = "linux")]
fn allow_embedded_sessions(app: &tauri::App) {
    use webkit2gtk::{CookieManagerExt, WebContextExt, WebViewExt, WebsiteDataManagerExt};
    let Some(window) = app.get_webview_window("main") else { return };
    let _ = window.with_webview(|webview| {
        let Some(context) = webview.inner().context() else { return };
        if let Some(cookie_manager) = context.cookie_manager() {
            cookie_manager.set_accept_policy(webkit2gtk::CookieAcceptPolicy::Always);
        }
        if let Some(data_manager) = context.website_data_manager() {
            data_manager.set_itp_enabled(false);
        }
    });
}

// LENS_DEBUG_URL=<url> opens that page in the current project at start, to test the app from a terminal.
#[tauri::command(async)]
fn debug_url() -> Option<String> {
    std::env::var("LENS_DEBUG_URL").ok()
}

// LENS_DEBUG_SNAPSHOT=<png> saves what the window shows every 3 s, to inspect the app from a terminal.
#[cfg(target_os = "linux")]
fn start_debug_snapshots(app: &tauri::App) {
    let Ok(path) = std::env::var("LENS_DEBUG_SNAPSHOT") else { return };
    let Some(window) = app.get_webview_window("main") else { return };
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(3));
        let path = path.clone();
        let _ = window.with_webview(move |webview| {
            use webkit2gtk::{SnapshotOptions, SnapshotRegion, WebViewExt};
            webview.inner().snapshot(SnapshotRegion::Visible, SnapshotOptions::NONE, None::<&gio::Cancellable>, move |result| {
                if let Ok(surface) = result {
                    if let Ok(mut file) = std::fs::File::create(&path) {
                        let _ = surface.write_to_png(&mut file);
                    }
                }
            });
        });
    });
}

#[cfg(not(target_os = "linux"))]
fn allow_embedded_sessions(_app: &tauri::App) {}

// ── Floating island ─────────────────────────────────────────────────────────────────────────────
// A transparent, always-on-top window at the top of the screen that loads the Workspaces island
// (http://localhost:4360/island.html). Clicks pass through it except over the island itself: the page
// reports the island's rect, and a thread watches the cursor to toggle click-through.

const ISLAND_URL: &str = "http://localhost:4360/island.html";
const ISLAND_WIDTH: f64 = 600.0;
const ISLAND_HEIGHT: f64 = 260.0;

#[derive(Default)]
struct IslandRect(Mutex<Option<(f64, f64, f64, f64)>>);

#[tauri::command]
fn island_rect(rect: State<IslandRect>, x: f64, y: f64, width: f64, height: f64) {
    *rect.0.lock().expect("island rect lock") = Some((x, y, width, height));
}

#[tauri::command]
fn island_focus_main(app: AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn start_island(app: &tauri::App) -> tauri::Result<()> {
    let url = ISLAND_URL.parse().expect("valid island url");
    let island = tauri::WebviewWindowBuilder::new(app, "island", tauri::WebviewUrl::External(url))
        .title("Lens · isla")
        .inner_size(ISLAND_WIDTH, ISLAND_HEIGHT)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .focused(false)
        .build()?;
    if let Ok(Some(monitor)) = island.primary_monitor() {
        let scale = monitor.scale_factor();
        let size = monitor.size().to_logical::<f64>(scale);
        let origin = monitor.position().to_logical::<f64>(scale);
        let _ = island.set_position(tauri::LogicalPosition::new(origin.x + (size.width - ISLAND_WIDTH) / 2.0, origin.y + 6.0));
    }
    let _ = island.set_ignore_cursor_events(true);
    let handle = app.handle().clone();
    std::thread::spawn(move || {
        let mut ignoring = true;
        loop {
            std::thread::sleep(Duration::from_millis(60));
            let Some(window) = handle.get_webview_window("island") else { break };
            let rect = *handle.state::<IslandRect>().0.lock().expect("island rect lock");
            let (Ok(cursor), Ok(position), Ok(scale)) = (window.cursor_position(), window.outer_position(), window.scale_factor()) else {
                continue;
            };
            let inside = rect.is_some_and(|(x, y, width, height)| {
                let local_x = (cursor.x - position.x as f64) / scale;
                let local_y = (cursor.y - position.y as f64) / scale;
                local_x >= x && local_x <= x + width && local_y >= y && local_y <= y + height
            });
            if inside == ignoring {
                ignoring = !inside;
                let _ = window.set_ignore_cursor_events(ignoring);
            }
        }
    });
    Ok(())
}

fn main() {
    // WebKitGTK asks rtkit (on the system bus) to make its network process's storage thread realtime, with a 200 ms
    // CPU budget; a dev server's hundreds of modules blow that budget, the kernel SIGKILLs the process and every page
    // reloads. Without the system bus the thread stays on the normal scheduler.
    std::env::set_var("DBUS_SYSTEM_BUS_ADDRESS", "unix:path=/nonexistent");
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_localhost::Builder::new(UI_PORT).build())
        .manage(StartedChildren::default())
        .manage(Ptys::default())
        .manage(IslandRect::default())
        .setup(|app| {
            start_missing_services(&app.state::<StartedChildren>());
            let ui_url = format!("http://localhost:{UI_PORT}").parse().expect("valid UI url");
            tauri::WebviewWindowBuilder::new(app, "main", tauri::WebviewUrl::External(ui_url))
                .title("Lens")
                .inner_size(1440.0, 920.0)
                .min_inner_size(960.0, 600.0)
                .decorations(false)
                .background_color(tauri::window::Color(10, 10, 10, 255))
                .build()?;
            allow_embedded_sessions(app);
            #[cfg(target_os = "linux")]
            start_debug_snapshots(app);
            if let Err(error) = start_island(app) {
                eprintln!("[lens] no se pudo abrir la isla flotante: {error}");
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            service_statuses,
            start_services,
            open_in_browser,
            projects,
            urls_up,
            agentation_request,
            session_proxy,
            debug_url,
            pty_spawn,
            pty_write,
            pty_resize,
            pty_kill,
            island_rect,
            island_focus_main
        ])
        .build(tauri::generate_context!())
        .expect("no se pudo crear la app");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            stop_started_services(&app_handle.state::<StartedChildren>());
            kill_all_ptys(&app_handle.state::<Ptys>());
        }
    });
}
