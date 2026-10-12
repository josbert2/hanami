// ── Cloud ────────────────────────────────────────────────────────────────────────────────────────────────────────────
// The account (Captura Cloud, packages/captura-cloud) and share links. The session's token is kept in account.json in
// the app's data folder; a share uploads the capture's file and gets back captura.josbert.dev/s/<slug>, which goes on
// the clipboard. Updating a share re-uploads the current file under the same link.
use std::fs::File;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_clipboard_manager::ClipboardExt;

use crate::library::{self, CaptureRecord};

const DEFAULT_SERVER: &str = "https://captura.josbert.dev";

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Account {
    server: String,
    email: String,
    name: String,
    token: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AccountStatus {
    server: String,
    email: Option<String>,
    name: Option<String>,
}

fn account_file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|dir| dir.join("account.json"))
}

fn load_account(app: &AppHandle) -> Option<Account> {
    serde_json::from_str(&std::fs::read_to_string(account_file(app)?).ok()?).ok()
}

fn save_account(app: &AppHandle, account: Option<&Account>) {
    let Some(file) = account_file(app) else { return };
    match account {
        Some(account) => {
            let _ = std::fs::write(file, serde_json::to_string(account).unwrap_or_default());
        }
        None => {
            let _ = std::fs::remove_file(file);
        }
    }
    let _ = app.emit("account", ());
}

fn agent() -> ureq::Agent {
    ureq::Agent::new_with_config(ureq::Agent::config_builder().http_status_as_error(false).build())
}

fn normalize_server(server: &str) -> String {
    let trimmed = server.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        DEFAULT_SERVER.into()
    } else if trimmed.contains("://") {
        trimmed.into()
    } else {
        format!("https://{trimmed}")
    }
}

// Header values have to be ASCII: the title goes percent-encoded, and the server decodes it.
fn percent_encode(text: &str) -> String {
    text.bytes()
        .map(|byte| match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (byte as char).to_string(),
            _ => format!("%{byte:02X}"),
        })
        .collect()
}

fn read_response(app: &AppHandle, response: Result<ureq::http::Response<ureq::Body>, ureq::Error>) -> Result<Value, String> {
    let mut response = response.map_err(|_| "No se pudo conectar con el servidor de Captura".to_string())?;
    let status = response.status().as_u16();
    let body: Value = response.body_mut().read_to_string().ok().and_then(|text| serde_json::from_str(&text).ok()).unwrap_or(Value::Null);
    if status == 401 && load_account(app).is_some() {
        save_account(app, None);
    }
    if status >= 400 {
        return Err(body["error"].as_str().unwrap_or("El servidor rechazó el pedido").to_string());
    }
    Ok(body)
}

fn signed_in(app: &AppHandle) -> Result<Account, String> {
    load_account(app).ok_or_else(|| "Inicia sesión en Base → Ajustes → Cuenta para compartir".into())
}

#[tauri::command]
pub fn account_status(app: AppHandle) -> AccountStatus {
    match load_account(&app) {
        Some(account) => AccountStatus { server: account.server, email: Some(account.email), name: Some(account.name) },
        None => AccountStatus { server: DEFAULT_SERVER.into(), email: None, name: None },
    }
}

#[tauri::command]
pub async fn account_server_config(app: AppHandle, server: String) -> Result<Value, String> {
    read_response(&app, agent().get(format!("{}/v1/config", normalize_server(&server))).call())
}

fn authenticate(app: &AppHandle, server: &str, path: &str, payload: Value) -> Result<AccountStatus, String> {
    let server = normalize_server(server);
    let body = read_response(app, agent().post(format!("{server}/v1/auth/{path}")).send_json(payload))?;
    let account = Account {
        server,
        email: body["user"]["email"].as_str().unwrap_or_default().into(),
        name: body["user"]["name"].as_str().unwrap_or_default().into(),
        token: body["token"].as_str().ok_or("El servidor no devolvió una sesión")?.into(),
    };
    save_account(app, Some(&account));
    Ok(account_status(app.clone()))
}

fn device_name() -> String {
    std::env::var("COMPUTERNAME").unwrap_or_else(|_| "PC".into())
}

#[tauri::command]
pub async fn account_login(app: AppHandle, server: String, email: String, password: String) -> Result<AccountStatus, String> {
    authenticate(&app, &server, "login", json!({ "email": email, "password": password, "device": device_name() }))
}

#[tauri::command]
pub async fn account_signup(app: AppHandle, server: String, email: String, password: String, name: String) -> Result<AccountStatus, String> {
    authenticate(&app, &server, "signup", json!({ "email": email, "password": password, "name": name, "device": device_name() }))
}

#[tauri::command]
pub async fn account_logout(app: AppHandle) {
    if let Some(account) = load_account(&app) {
        let _ = agent().post(format!("{}/v1/auth/logout", account.server)).header("Authorization", format!("Bearer {}", account.token)).send_empty();
    }
    save_account(&app, None);
}

#[tauri::command]
pub async fn account_change_password(app: AppHandle, current_password: String, new_password: String) -> Result<(), String> {
    let account = signed_in(&app)?;
    read_response(
        &app,
        agent()
            .post(format!("{}/v1/account/password", account.server))
            .header("Authorization", format!("Bearer {}", account.token))
            .send_json(json!({ "currentPassword": current_password, "newPassword": new_password })),
    )
    .map(|_| ())
}

fn content_type(path: &Path) -> &'static str {
    match path.extension().and_then(|extension| extension.to_str()) {
        Some("mp4") => "video/mp4",
        Some("jpg" | "jpeg") => "image/jpeg",
        Some("gif") => "image/gif",
        _ => "image/png",
    }
}

fn upload(app: &AppHandle, account: &Account, record: &CaptureRecord, method: &str, url: String) -> Result<Value, String> {
    let path = Path::new(&record.path);
    let file = File::open(path).map_err(|error| error.to_string())?;
    let title = record.ai_title.clone().filter(|title| !title.is_empty()).unwrap_or_else(|| record.name.clone());
    let request = match method {
        "PUT" => agent().put(url),
        _ => agent().post(url),
    }
    .header("Authorization", format!("Bearer {}", account.token))
    .header("Content-Type", content_type(path))
    .header("X-Title", percent_encode(&title))
    .header("X-Width", record.width.to_string())
    .header("X-Height", record.height.to_string())
    .header("X-Duration-Ms", record.duration_ms.to_string());
    read_response(app, request.send(file))
}

fn remember_share(app: &AppHandle, id: &str, share: &Value) -> Result<CaptureRecord, String> {
    let url = share["url"].as_str().ok_or("El servidor no devolvió el enlace")?.to_string();
    let slug = share["slug"].as_str().unwrap_or_default().to_string();
    let _ = app.clipboard().write_text(url.clone());
    library::update(app, id, |record| {
        record.share_slug = Some(slug);
        record.share_url = Some(url);
        record.shared_version = Some(record.version);
    })
    .ok_or_else(|| "Esa captura ya no existe".into())
}

#[tauri::command]
pub async fn share_create(app: AppHandle, id: String) -> Result<CaptureRecord, String> {
    let account = signed_in(&app)?;
    let record = library::get(&app, &id).ok_or("Esa captura ya no existe")?;
    // Already shared: the same link, brought up to date first if the capture was edited since.
    if let (Some(url), Some(slug)) = (&record.share_url, &record.share_slug) {
        if record.shared_version == Some(record.version) {
            let _ = app.clipboard().write_text(url.clone());
            return Ok(record);
        }
        let share = upload(&app, &account, &record, "PUT", format!("{}/v1/shares/{slug}", account.server))?;
        return remember_share(&app, &id, &share);
    }
    let _ = app.emit("toast", ("info", "Subiendo…", record.name.clone()));
    let share = upload(&app, &account, &record, "POST", format!("{}/v1/shares", account.server))?;
    let updated = remember_share(&app, &id, &share)?;
    let _ = app.emit("toast", ("success", "Enlace copiado", updated.share_url.clone().unwrap_or_default()));
    Ok(updated)
}

#[tauri::command]
pub async fn share_update(app: AppHandle, id: String) -> Result<CaptureRecord, String> {
    let account = signed_in(&app)?;
    let record = library::get(&app, &id).ok_or("Esa captura ya no existe")?;
    let slug = record.share_slug.clone().ok_or("Esa captura no está compartida")?;
    let share = upload(&app, &account, &record, "PUT", format!("{}/v1/shares/{slug}", account.server))?;
    remember_share(&app, &id, &share)
}

#[tauri::command]
pub async fn share_stop(app: AppHandle, id: String) -> Result<(), String> {
    let account = signed_in(&app)?;
    let record = library::get(&app, &id).ok_or("Esa captura ya no existe")?;
    if let Some(slug) = &record.share_slug {
        read_response(
            &app,
            agent().delete(format!("{}/v1/shares/{slug}", account.server)).header("Authorization", format!("Bearer {}", account.token)).call(),
        )?;
    }
    library::update(&app, &id, |record| {
        record.share_slug = None;
        record.share_url = None;
        record.shared_version = None;
    });
    Ok(())
}

#[tauri::command]
pub async fn share_list(app: AppHandle) -> Result<Value, String> {
    let account = signed_in(&app)?;
    let body = read_response(&app, agent().get(format!("{}/v1/shares", account.server)).header("Authorization", format!("Bearer {}", account.token)).call())?;
    Ok(body["shares"].clone())
}
