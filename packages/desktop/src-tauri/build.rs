// The UI is served from http://localhost (a remote origin for Tauri), which may only call app commands that are
// declared here and granted in capabilities/default.json.
const APP_COMMANDS: &[&str] = &[
    "service_statuses",
    "start_services",
    "open_in_browser",
    "projects",
    "urls_up",
    "agentation_request",
    "session_proxy",
    "debug_url",
    "pty_spawn",
    "pty_write",
    "pty_resize",
    "pty_kill",
    "island_rect",
    "island_focus_main",
];

fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(APP_COMMANDS)),
    )
    .expect("failed to run tauri-build");
}
