//! Image paste on Linux. WebKitGTK hands the page an empty clipboard for
//! bitmaps (a screenshot pasted with Ctrl+V arrives with no files), so the page
//! asks the shell instead and gets the image bytes read from the system
//! clipboard: wl-paste under Wayland, xclip under X11. Elsewhere the webview
//! already delivers pasted images and this returns nothing.
use tauri::ipc::Response;

const MAX_IMAGE_BYTES: usize = 25 * 1024 * 1024;

#[cfg(target_os = "linux")]
fn read(cmd: &str, args: &[&str]) -> Option<Vec<u8>> {
    let out = std::process::Command::new(cmd).args(args).output().ok()?;
    out.status.success().then_some(out.stdout)
}

/// The image type to ask for among what the clipboard offers, PNG first.
#[cfg(target_os = "linux")]
fn pick(types: &str) -> Option<String> {
    let images: Vec<&str> = types.lines().map(str::trim).filter(|t| t.starts_with("image/")).collect();
    images
        .iter()
        .find(|t| **t == "image/png")
        .or_else(|| images.first())
        .map(|t| t.to_string())
}

#[cfg(target_os = "linux")]
fn clipboard_bytes() -> Option<(String, Vec<u8>)> {
    if std::env::var_os("WAYLAND_DISPLAY").is_some() {
        let kind = pick(&String::from_utf8_lossy(&read("wl-paste", &["--list-types"])?))?;
        let bytes = read("wl-paste", &["--no-newline", "--type", &kind])?;
        return Some((kind, bytes));
    }
    let types = read("xclip", &["-selection", "clipboard", "-t", "TARGETS", "-o"])?;
    let kind = pick(&String::from_utf8_lossy(&types))?;
    let bytes = read("xclip", &["-selection", "clipboard", "-t", &kind, "-o"])?;
    Some((kind, bytes))
}

#[cfg(not(target_os = "linux"))]
fn clipboard_bytes() -> Option<(String, Vec<u8>)> {
    None
}

/// The clipboard's image as `<mime>\n<bytes>`, or empty when there is none.
#[tauri::command]
pub async fn clipboard_image() -> Result<Response, String> {
    let Some((kind, bytes)) = clipboard_bytes() else { return Ok(Response::new(Vec::new())) };
    if bytes.is_empty() {
        return Ok(Response::new(Vec::new()));
    }
    if bytes.len() > MAX_IMAGE_BYTES {
        return Err("The copied image is over 25 MB.".into());
    }
    let mut out = format!("{kind}\n").into_bytes();
    out.extend(bytes);
    Ok(Response::new(out))
}

#[cfg(all(test, target_os = "linux"))]
mod tests {
    use super::pick;

    #[test]
    fn prefers_png_and_skips_text() {
        assert_eq!(pick("text/plain\nimage/jpeg\nimage/png\n").as_deref(), Some("image/png"));
        assert_eq!(pick("TARGETS\nimage/bmp").as_deref(), Some("image/bmp"));
        assert_eq!(pick("text/plain\nUTF8_STRING"), None);
    }
}
