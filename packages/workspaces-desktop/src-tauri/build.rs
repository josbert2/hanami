// The app's commands are declared so the capabilities can allow them: Tauri only lets a page call the commands a
// capability names (capabilities/workspaces.json for Workspaces, default.json for the capture editor and cards).
const COMMANDS: &[&str] = &[
    "window_minimize",
    "window_toggle_maximize",
    "window_start_dragging",
    "window_close",
    "window_quit",
    "window_show",
    "window_get_state",
    "window_attention",
    "open_external",
    "backend_mode_get",
    "backend_mode_set",
    "capture_image",
    "capture_copy",
    "capture_save",
    "capture_close",
    "quick_take",
    "quick_layout",
    "quick_copy",
    "quick_save",
    "quick_edit",
    "quick_dismiss",
];

fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(COMMANDS)))
        .expect("failed to run tauri-build");
}
