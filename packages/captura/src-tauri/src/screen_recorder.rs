// ── Screen track ─────────────────────────────────────────────────────────────────────────────────────────────────────
// One segment is one Windows.Graphics.Capture session encoded to H.264 by Windows' own (hardware) encoder. Pausing ends
// the segment and resuming starts the next one; the segments are joined when the recording stops. An area is the
// display's capture cropped on the CPU, since the encoder only takes whole surfaces.
use std::path::PathBuf;
use std::time::Duration;

use windows_capture::capture::{CaptureControl, Context, GraphicsCaptureApiHandler};
use windows_capture::encoder::{AudioSettingsBuilder, ContainerSettingsBuilder, VideoEncoder, VideoSettingsBuilder, VideoSettingsSubType};
use windows_capture::frame::Frame;
use windows_capture::graphics_capture_api::InternalCaptureControl;
use windows_capture::monitor::Monitor;
use windows_capture::settings::{
    ColorFormat, CursorCaptureSettings, DirtyRegionSettings, DrawBorderSettings, MinimumUpdateIntervalSettings, SecondaryWindowSettings, Settings,
};
use windows_capture::window::Window;

// Bits per second for 1920×1080 at "high"; other sizes scale with their pixel count.
const HIGH_QUALITY_BITRATE: f64 = 16_000_000.0;
const STANDARD_QUALITY_BITRATE: f64 = 8_000_000.0;
const REFERENCE_PIXELS: f64 = 1920.0 * 1080.0;
const MIN_BITRATE: f64 = 2_000_000.0;
const BYTES_PER_PIXEL: usize = 4;

#[derive(Clone, Copy)]
pub enum ScreenSource {
    Monitor(u32),
    Window(u32),
}

#[derive(Clone, Copy)]
pub struct Crop {
    pub x: u32,
    pub y: u32,
    pub width: u32,
    pub height: u32,
}

#[derive(Clone)]
pub struct SegmentOptions {
    pub source: ScreenSource,
    pub crop: Option<Crop>,
    pub fps: u32,
    pub is_high_quality: bool,
    pub shows_cursor: bool,
}

pub struct SegmentFlags {
    path: PathBuf,
    options: SegmentOptions,
}

pub struct SegmentHandler {
    encoder: Option<VideoEncoder>,
    path: PathBuf,
    options: SegmentOptions,
    padded: Vec<u8>,
    flipped: Vec<u8>,
    pub size: Option<(u32, u32)>,
    pub error: Option<String>,
}

fn even(value: u32) -> u32 {
    (value & !1).max(2)
}

impl SegmentHandler {
    fn encoder_for(&self, width: u32, height: u32) -> Result<VideoEncoder, String> {
        let pixels = (width * height) as f64;
        let bitrate = if self.options.is_high_quality { HIGH_QUALITY_BITRATE } else { STANDARD_QUALITY_BITRATE } * pixels / REFERENCE_PIXELS;
        VideoEncoder::new(
            VideoSettingsBuilder::new(width, height)
                .sub_type(VideoSettingsSubType::H264)
                .frame_rate(self.options.fps)
                .bitrate(bitrate.max(MIN_BITRATE) as u32),
            AudioSettingsBuilder::default().disabled(true),
            ContainerSettingsBuilder::default(),
            &self.path,
        )
        .map_err(|error| error.to_string())
    }

    fn handle(&mut self, frame: &mut Frame) -> Result<(), String> {
        let timestamp = frame.timestamp().map_err(|error| error.to_string())?.Duration;
        let Some(crop) = self.options.crop else {
            if self.encoder.is_none() {
                let size = (even(frame.width()), even(frame.height()));
                self.encoder = Some(self.encoder_for(size.0, size.1)?);
                self.size = Some(size);
            }
            return self.encoder.as_mut().unwrap().send_frame(frame).map_err(|error| error.to_string());
        };
        let width = even(crop.width.min(frame.width().saturating_sub(crop.x)));
        let height = even(crop.height.min(frame.height().saturating_sub(crop.y)));
        if self.encoder.is_none() {
            self.encoder = Some(self.encoder_for(width, height)?);
            self.size = Some((width, height));
        }
        let buffer = frame.buffer_crop(crop.x, crop.y, crop.x + width, crop.y + height).map_err(|error| error.to_string())?;
        let pixels = buffer.as_nopadding_buffer(&mut self.padded);
        // The encoder's buffer path wants rows bottom to top.
        let row_length = width as usize * BYTES_PER_PIXEL;
        self.flipped.resize(pixels.len(), 0);
        for (row_index, row) in pixels.chunks_exact(row_length).enumerate() {
            let target_row = height as usize - 1 - row_index;
            self.flipped[target_row * row_length..(target_row + 1) * row_length].copy_from_slice(row);
        }
        self.encoder.as_mut().unwrap().send_frame_buffer(&self.flipped, timestamp).map_err(|error| error.to_string())
    }

    pub fn finish(&mut self) -> Result<(), String> {
        match self.encoder.take() {
            Some(encoder) => encoder.finish().map_err(|error| error.to_string()),
            None => Err("La grabación no recibió ningún cuadro".into()),
        }
    }
}

impl GraphicsCaptureApiHandler for SegmentHandler {
    type Flags = SegmentFlags;
    type Error = String;

    fn new(context: Context<Self::Flags>) -> Result<Self, Self::Error> {
        Ok(Self {
            encoder: None,
            path: context.flags.path,
            options: context.flags.options,
            padded: Vec::new(),
            flipped: Vec::new(),
            size: None,
            error: None,
        })
    }

    fn on_frame_arrived(&mut self, frame: &mut Frame, _control: InternalCaptureControl) -> Result<(), Self::Error> {
        if self.error.is_some() {
            return Ok(());
        }
        if let Err(error) = self.handle(frame) {
            self.error = Some(error);
        }
        Ok(())
    }
}

pub struct ScreenSegment {
    control: Option<CaptureControl<SegmentHandler, String>>,
    pub path: PathBuf,
}

impl ScreenSegment {
    pub fn start(path: PathBuf, options: SegmentOptions) -> Result<Self, String> {
        let cursor = if options.shows_cursor { CursorCaptureSettings::WithCursor } else { CursorCaptureSettings::WithoutCursor };
        let interval = MinimumUpdateIntervalSettings::Custom(Duration::from_micros(1_000_000 / options.fps.max(1) as u64));
        let flags = SegmentFlags { path: path.clone(), options: options.clone() };
        let control = match options.source {
            ScreenSource::Monitor(id) => SegmentHandler::start_free_threaded(Settings::new(
                Monitor::from_raw_hmonitor(id as usize as *mut std::ffi::c_void),
                cursor,
                DrawBorderSettings::WithoutBorder,
                SecondaryWindowSettings::Default,
                interval,
                DirtyRegionSettings::Default,
                ColorFormat::Bgra8,
                flags,
            )),
            ScreenSource::Window(id) => SegmentHandler::start_free_threaded(Settings::new(
                Window::from_raw_hwnd(id as usize as *mut std::ffi::c_void),
                cursor,
                DrawBorderSettings::WithoutBorder,
                SecondaryWindowSettings::Include,
                interval,
                DirtyRegionSettings::Default,
                ColorFormat::Bgra8,
                flags,
            )),
        }
        .map_err(|error| error.to_string())?;
        Ok(Self { control: Some(control), path })
    }

    // Stops the capture, then closes the file; returns the segment's size.
    pub fn finish(mut self) -> Result<(u32, u32), String> {
        let Some(control) = self.control.take() else { return Err("La grabación ya terminó".into()) };
        let handler = control.callback();
        control.stop().map_err(|error| error.to_string())?;
        let mut handler = handler.lock();
        if let Some(error) = handler.error.take() {
            return Err(error);
        }
        let size = handler.size.ok_or("La grabación no recibió ningún cuadro")?;
        handler.finish()?;
        Ok(size)
    }
}

impl Drop for ScreenSegment {
    fn drop(&mut self) {
        if let Some(control) = self.control.take() {
            let handler = control.callback();
            let _ = control.stop();
            let _ = handler.lock().finish();
        }
    }
}
