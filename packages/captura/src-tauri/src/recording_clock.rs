// The recording's own time: wall time minus every pause. Shared by the cursor track, the controls and the audio.
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

pub struct RecordingClock {
    started_at: Instant,
    paused_total: Mutex<Duration>,
    paused_at: Mutex<Option<Instant>>,
    pause_flag: Arc<AtomicBool>,
}

impl RecordingClock {
    pub fn new() -> Self {
        Self {
            started_at: Instant::now(),
            paused_total: Mutex::new(Duration::ZERO),
            paused_at: Mutex::new(None),
            pause_flag: Arc::new(AtomicBool::new(false)),
        }
    }

    // The flag the audio tracks check from their callbacks.
    pub fn pause_flag(&self) -> Arc<AtomicBool> {
        self.pause_flag.clone()
    }

    pub fn is_paused(&self) -> bool {
        self.pause_flag.load(Ordering::Relaxed)
    }

    pub fn pause(&self) {
        *self.paused_at.lock().unwrap() = Some(Instant::now());
        self.pause_flag.store(true, Ordering::Relaxed);
    }

    pub fn resume(&self) {
        if let Some(paused_at) = self.paused_at.lock().unwrap().take() {
            *self.paused_total.lock().unwrap() += paused_at.elapsed();
        }
        self.pause_flag.store(false, Ordering::Relaxed);
    }

    pub fn elapsed_ms(&self) -> u64 {
        let paused_now = self.paused_at.lock().unwrap().map(|paused_at| paused_at.elapsed()).unwrap_or_default();
        let paused = *self.paused_total.lock().unwrap() + paused_now;
        self.started_at.elapsed().saturating_sub(paused).as_millis() as u64
    }
}
