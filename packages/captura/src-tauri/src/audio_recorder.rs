// ── Audio tracks ─────────────────────────────────────────────────────────────────────────────────────────────────────
// The microphone and the system's sound are separate WAV tracks, like Shotbase's microphone.m4a / system.m4a. System
// sound is WASAPI loopback: cpal turns an input stream on an output device into one. Samples that arrive while the
// recording is paused are dropped, so the tracks line up with the video segments.
use std::fs::File;
use std::io::BufWriter;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::Duration;

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::SampleFormat;

const STOP_POLL: Duration = Duration::from_millis(50);

#[derive(Clone, Copy)]
pub enum AudioSource {
    Microphone,
    System,
}

type Writer = hound::WavWriter<BufWriter<File>>;

pub struct AudioRecorder {
    stop: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
    pub path: PathBuf,
}

fn write_samples(writer: &Mutex<Option<Writer>>, samples: impl Iterator<Item = i16>) {
    if let Some(writer) = writer.lock().unwrap().as_mut() {
        for sample in samples {
            let _ = writer.write_sample(sample);
        }
    }
}

fn record(source: AudioSource, path: &Path, is_paused: Arc<AtomicBool>, stop: Arc<AtomicBool>, started: &mpsc::Sender<Result<(), String>>) -> Result<(), String> {
    let host = cpal::default_host();
    let device = match source {
        AudioSource::Microphone => host.default_input_device(),
        AudioSource::System => host.default_output_device(),
    }
    .ok_or("No se encontró el dispositivo de audio")?;
    let config = match source {
        AudioSource::Microphone => device.default_input_config(),
        AudioSource::System => device.default_output_config(),
    }
    .map_err(|error| error.to_string())?;
    let spec = hound::WavSpec {
        channels: config.channels(),
        sample_rate: config.sample_rate(),
        bits_per_sample: 16,
        sample_format: hound::SampleFormat::Int,
    };
    let writer = Arc::new(Mutex::new(Some(hound::WavWriter::create(path, spec).map_err(|error| error.to_string())?)));
    let callback_writer = writer.clone();
    let sample_format = config.sample_format();
    let stream = device
        .build_input_stream_raw(
            config.config(),
            sample_format,
            move |data: &cpal::Data, _: &cpal::InputCallbackInfo| {
                if is_paused.load(Ordering::Relaxed) {
                    return;
                }
                match sample_format {
                    SampleFormat::F32 => {
                        if let Some(samples) = data.as_slice::<f32>() {
                            write_samples(&callback_writer, samples.iter().map(|sample| (sample.clamp(-1.0, 1.0) * i16::MAX as f32) as i16));
                        }
                    }
                    SampleFormat::I16 => {
                        if let Some(samples) = data.as_slice::<i16>() {
                            write_samples(&callback_writer, samples.iter().copied());
                        }
                    }
                    _ => {}
                }
            },
            |error| eprintln!("captura: error de audio: {error}"),
            None,
        )
        .map_err(|error| error.to_string())?;
    stream.play().map_err(|error| error.to_string())?;
    let _ = started.send(Ok(()));
    while !stop.load(Ordering::Relaxed) {
        thread::sleep(STOP_POLL);
    }
    drop(stream);
    if let Some(writer) = writer.lock().unwrap().take() {
        writer.finalize().map_err(|error| error.to_string())?;
    }
    Ok(())
}

impl AudioRecorder {
    // The stream lives on its own thread (cpal streams can't move between threads); this waits until it either plays or
    // fails, so a missing device is reported right away.
    pub fn start(source: AudioSource, path: PathBuf, is_paused: Arc<AtomicBool>) -> Result<Self, String> {
        let stop = Arc::new(AtomicBool::new(false));
        let (started, has_started) = mpsc::channel::<Result<(), String>>();
        let thread = {
            let (stop, path) = (stop.clone(), path.clone());
            thread::spawn(move || {
                if let Err(error) = record(source, &path, is_paused, stop, &started) {
                    let _ = started.send(Err(error));
                }
            })
        };
        has_started.recv().unwrap_or_else(|_| Err("El audio se detuvo al empezar".into()))?;
        Ok(Self { stop, thread: Some(thread), path })
    }

    pub fn finish(mut self) {
        self.stop.store(true, Ordering::Relaxed);
        if let Some(thread) = self.thread.take() {
            let _ = thread.join();
        }
    }
}
