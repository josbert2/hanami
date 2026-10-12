// ── Cursor track ─────────────────────────────────────────────────────────────────────────────────────────────────────
// Where the cursor was and when it clicked, sixty times a second, relative to the recorded region and on the
// recording's own clock (pauses taken out). The Motion editor reads it for its automatic zooms.
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::Duration;

use serde::Serialize;

use crate::recording_clock::RecordingClock;

const SAMPLE_INTERVAL: Duration = Duration::from_millis(16);

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CursorEvent {
    pub time_ms: u64,
    pub x: i32,
    pub y: i32,
    // move | down | up
    pub kind: &'static str,
}

pub struct CursorTracker {
    stop: Arc<AtomicBool>,
    events: Arc<Mutex<Vec<CursorEvent>>>,
    thread: Option<JoinHandle<()>>,
}

#[cfg(windows)]
fn sample() -> Option<(i32, i32, bool)> {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON};
    use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;
    let mut point = POINT::default();
    unsafe { GetCursorPos(&mut point).ok()? };
    let is_pressed = unsafe { GetAsyncKeyState(VK_LBUTTON.0 as i32) } < 0;
    Some((point.x, point.y, is_pressed))
}

#[cfg(not(windows))]
fn sample() -> Option<(i32, i32, bool)> {
    None
}

impl CursorTracker {
    pub fn start(origin: (i32, i32), clock: Arc<RecordingClock>) -> Self {
        let stop = Arc::new(AtomicBool::new(false));
        let events = Arc::new(Mutex::new(Vec::new()));
        let thread = {
            let (stop, events) = (stop.clone(), events.clone());
            thread::spawn(move || {
                let mut last: Option<(i32, i32, bool)> = None;
                while !stop.load(Ordering::Relaxed) {
                    thread::sleep(SAMPLE_INTERVAL);
                    if clock.is_paused() {
                        continue;
                    }
                    let Some(current) = sample() else { continue };
                    if last == Some(current) {
                        continue;
                    }
                    let was_pressed = last.is_some_and(|(_, _, is_pressed)| is_pressed);
                    let kind = match (was_pressed, current.2) {
                        (false, true) => "down",
                        (true, false) => "up",
                        _ => "move",
                    };
                    events.lock().unwrap().push(CursorEvent {
                        time_ms: clock.elapsed_ms(),
                        x: current.0 - origin.0,
                        y: current.1 - origin.1,
                        kind,
                    });
                    last = Some(current);
                }
            })
        };
        Self { stop, events, thread: Some(thread) }
    }

    pub fn finish(mut self) -> Vec<CursorEvent> {
        self.stop.store(true, Ordering::Relaxed);
        if let Some(thread) = self.thread.take() {
            let _ = thread.join();
        }
        std::mem::take(&mut *self.events.lock().unwrap())
    }
}
