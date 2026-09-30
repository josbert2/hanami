#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::net::{SocketAddr, TcpStream};
use std::os::unix::process::CommandExt;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;

use serde::Serialize;
use tauri::{Manager, RunEvent, State};

const PORT_CHECK_TIMEOUT: Duration = Duration::from_millis(300);

struct Service {
    id: &'static str,
    name: &'static str,
    port: u16,
    // Relative to the monorepo root; the command runs through a login shell so nvm's Node is on PATH.
    workdir: &'static str,
    command: &'static str,
}

const SERVICES: [Service; 4] = [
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

#[tauri::command]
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

#[tauri::command]
fn start_services(children: State<StartedChildren>) {
    start_missing_services(&children);
}

#[tauri::command]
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

fn main() {
    let app = tauri::Builder::default()
        .manage(StartedChildren::default())
        .setup(|app| {
            start_missing_services(&app.state::<StartedChildren>());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![service_statuses, start_services, open_in_browser])
        .build(tauri::generate_context!())
        .expect("no se pudo crear la app");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            stop_started_services(&app_handle.state::<StartedChildren>());
        }
    });
}
