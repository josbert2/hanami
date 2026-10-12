// ── Webpage capture ──────────────────────────────────────────────────────────────────────────────────────────────────
// Shotbase sends the URL to a paid service (ScreenshotOne). Here a WebView2 off screen loads it and Chromium's DevTools
// protocol does the rest: device size and user agent, dark mode, hiding chat bubbles and cookie banners, scrolling once
// through the page so lazy images load, and a full-page screenshot.
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, Instant};

use base64::Engine;
use image::RgbaImage;
use serde::Deserialize;
use serde_json::{json, Value};
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
use windows::core::HSTRING;

const WINDOW_LABEL: &str = "web-capture";
const OFFSCREEN_POSITION: f64 = -32_000.0;
const CALL_TIMEOUT: Duration = Duration::from_secs(30);
const LOAD_TIMEOUT: Duration = Duration::from_secs(30);
const POLL_INTERVAL: Duration = Duration::from_millis(300);
const WEBVIEW_SETTLE: Duration = Duration::from_millis(400);
const AFTER_LOAD_SETTLE: Duration = Duration::from_millis(1200);
// Chromium can't paint a single surface taller than this.
const MAX_CAPTURE_HEIGHT_PX: f64 = 16_384.0;

const MOBILE_USER_AGENT: &str =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const TABLET_USER_AGENT: &str =
    "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

const COOKIE_BANNER_SELECTORS: &str = "#onetrust-consent-sdk, #onetrust-banner-sdk, #CybotCookiebotDialog, .cc-window, .cookie-banner, #cookie-banner, \
[id*='cookie-consent'], [class*='cookie-consent'], #usercentrics-root, .qc-cmp2-container, #didomi-host, #truste-consent-track, .truste_box_overlay";
const CHAT_WIDGET_SELECTORS: &str = "#intercom-container, .intercom-lightweight-app, #hubspot-messages-iframe-container, #drift-widget-container, \
#drift-frame-controller, #crisp-chatbox, .crisp-client, #tidio-chat, .zEWidget-launcher, iframe#launcher, #fc_frame, .tawk-min-container, #chat-widget-container";

// Scrolls to the bottom a screen at a time (lazy images and infinite lists load as they come into view), then back up.
const LAZY_LOAD_SCRIPT: &str = "new Promise((resolve) => { let steps = 0; const step = () => { window.scrollBy(0, window.innerHeight); steps += 1; \
if (steps < 40 && window.scrollY + window.innerHeight < document.documentElement.scrollHeight) { setTimeout(step, 150); } \
else { window.scrollTo(0, 0); setTimeout(resolve, 400); } }; step(); })";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WebCaptureRequest {
    url: String,
    // desktop | tablet | mobile
    device: String,
    is_dark: bool,
    hides_chat_widgets: bool,
    hides_cookie_banners: bool,
    is_full_page: bool,
}

struct Device {
    width: u32,
    height: u32,
    scale: f64,
    is_mobile: bool,
    user_agent: Option<&'static str>,
}

fn device(name: &str) -> Device {
    match name {
        "tablet" => Device { width: 768, height: 1024, scale: 2.0, is_mobile: true, user_agent: Some(TABLET_USER_AGENT) },
        "mobile" => Device { width: 375, height: 812, scale: 2.0, is_mobile: true, user_agent: Some(MOBILE_USER_AGENT) },
        _ => Device { width: 1920, height: 1080, scale: 1.0, is_mobile: false, user_agent: None },
    }
}

pub fn normalize_url(input: &str) -> Result<Url, String> {
    let trimmed = input.trim();
    let candidate = if trimmed.contains("://") { trimmed.to_string() } else { format!("https://{trimmed}") };
    let url = Url::parse(&candidate).map_err(|_| "La URL de la página no es válida".to_string())?;
    if !matches!(url.scheme(), "http" | "https") || url.host_str().is_none_or(|host| !host.contains('.') && host != "localhost") {
        return Err("La URL de la página no es válida".into());
    }
    Ok(url)
}

// One DevTools protocol call. WebView2 answers on the UI thread; this (a worker thread) waits for it.
fn call(window: &WebviewWindow, method: &str, params: Value) -> Result<Value, String> {
    let (sender, receiver) = mpsc::channel::<Result<String, String>>();
    let (method, params) = (method.to_string(), params.to_string());
    let failure_sender = sender.clone();
    window
        .with_webview(move |webview| {
            let result = (|| -> windows::core::Result<()> {
                let core = unsafe { webview.controller().CoreWebView2()? };
                let handler = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |outcome, json| {
                    let _ = sender.send(outcome.map(|_| json).map_err(|error| error.message().to_string()));
                    Ok(())
                }));
                unsafe { core.CallDevToolsProtocolMethod(&HSTRING::from(method.as_str()), &HSTRING::from(params.as_str()), &handler) }
            })();
            if let Err(error) = result {
                let _ = failure_sender.send(Err(error.message().to_string()));
            }
        })
        .map_err(|error| error.to_string())?;
    let json = receiver.recv_timeout(CALL_TIMEOUT).map_err(|_| "La página no respondió".to_string())??;
    serde_json::from_str(&json).map_err(|error| error.to_string())
}

fn evaluate(window: &WebviewWindow, expression: &str, awaits_promise: bool) -> Result<Value, String> {
    let response = call(window, "Runtime.evaluate", json!({ "expression": expression, "returnByValue": true, "awaitPromise": awaits_promise }))?;
    Ok(response["result"]["value"].clone())
}

fn hiding_script(request: &WebCaptureRequest) -> Option<String> {
    let selectors: Vec<&str> = [(request.hides_cookie_banners, COOKIE_BANNER_SELECTORS), (request.hides_chat_widgets, CHAT_WIDGET_SELECTORS)]
        .into_iter()
        .filter_map(|(is_on, selectors)| is_on.then_some(selectors))
        .collect();
    if selectors.is_empty() {
        return None;
    }
    let css = format!("{} {{ display: none !important; }}", selectors.join(", "));
    Some(format!(
        "(() => {{ const add = () => {{ const style = document.createElement('style'); style.textContent = {css:?}; (document.head || document.documentElement).appendChild(style); }}; \
         if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add(); }})();"
    ))
}

fn run(window: &WebviewWindow, request: &WebCaptureRequest, url: &Url) -> Result<RgbaImage, String> {
    let device = device(&request.device);
    call(
        window,
        "Emulation.setDeviceMetricsOverride",
        json!({ "width": device.width, "height": device.height, "deviceScaleFactor": device.scale, "mobile": device.is_mobile }),
    )?;
    if let Some(user_agent) = device.user_agent {
        call(window, "Emulation.setUserAgentOverride", json!({ "userAgent": user_agent }))?;
    }
    call(
        window,
        "Emulation.setEmulatedMedia",
        json!({ "features": [{ "name": "prefers-color-scheme", "value": if request.is_dark { "dark" } else { "light" } }] }),
    )?;
    call(window, "Page.enable", json!({}))?;
    if let Some(script) = hiding_script(request) {
        call(window, "Page.addScriptToEvaluateOnNewDocument", json!({ "source": script }))?;
    }
    let navigation = call(window, "Page.navigate", json!({ "url": url.as_str() }))?;
    if let Some(error) = navigation["errorText"].as_str().filter(|error| !error.is_empty()) {
        return Err(format!("No se pudo abrir la página ({error})"));
    }
    let started = Instant::now();
    while evaluate(window, "document.readyState", false).ok().and_then(|state| state.as_str().map(str::to_string)).as_deref() != Some("complete") {
        if started.elapsed() > LOAD_TIMEOUT {
            return Err("La página tardó demasiado en cargar".into());
        }
        thread::sleep(POLL_INTERVAL);
    }
    if request.is_full_page {
        let _ = evaluate(window, LAZY_LOAD_SCRIPT, true);
    }
    thread::sleep(AFTER_LOAD_SETTLE);
    let metrics = call(window, "Page.getLayoutMetrics", json!({}))?;
    let content_height = metrics["cssContentSize"]["height"].as_f64().or_else(|| metrics["contentSize"]["height"].as_f64()).unwrap_or(device.height as f64);
    let capture_height = if request.is_full_page { content_height.max(device.height as f64) } else { device.height as f64 };
    if capture_height * device.scale > MAX_CAPTURE_HEIGHT_PX {
        return Err("La página es demasiado larga. Prueba solo la parte visible o una página más corta.".into());
    }
    let screenshot = call(
        window,
        "Page.captureScreenshot",
        json!({
            "format": "png",
            "fromSurface": true,
            "captureBeyondViewport": request.is_full_page,
            "clip": { "x": 0, "y": 0, "width": device.width, "height": capture_height, "scale": 1 }
        }),
    )?;
    let data = screenshot["data"].as_str().ok_or("No se pudo capturar la página")?;
    let bytes = base64::engine::general_purpose::STANDARD.decode(data).map_err(|error| error.to_string())?;
    Ok(image::load_from_memory(&bytes).map_err(|error| error.to_string())?.to_rgba8())
}

pub fn capture(app: &AppHandle, request: &WebCaptureRequest) -> Result<(RgbaImage, String), String> {
    let url = normalize_url(&request.url)?;
    if let Some(stale) = app.get_webview_window(WINDOW_LABEL) {
        let _ = stale.destroy();
    }
    let device = device(&request.device);
    let window = WebviewWindowBuilder::new(app, WINDOW_LABEL, WebviewUrl::External("about:blank".parse().map_err(|_| "URL inválida")?))
        .title("Captura web")
        .decorations(false)
        .skip_taskbar(true)
        .focused(false)
        .position(OFFSCREEN_POSITION, OFFSCREEN_POSITION)
        .inner_size(device.width as f64, device.height as f64)
        .build()
        .map_err(|error| error.to_string())?;
    thread::sleep(WEBVIEW_SETTLE);
    let result = run(&window, request, &url);
    let _ = window.destroy();
    result.map(|image| (image, url.to_string()))
}
