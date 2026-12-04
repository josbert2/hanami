// The setup's own commands, declared so capabilities/default.json can allow them.
const COMMANDS: &[&str] = &["setup_info", "pick_folder", "install", "uninstall", "launch", "finish"];

fn main() {
    println!("cargo:rerun-if-changed=payload/workspaces-desktop.exe");
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(COMMANDS)))
        .expect("failed to run tauri-build");
}
