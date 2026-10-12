// ── Final video ──────────────────────────────────────────────────────────────────────────────────────────────────────
// Joins the screen segments and lays the audio tracks under them with Windows' own MediaComposition (no ffmpeg), into
// an H.264 MP4 at the recording's size.
use std::path::Path;

use windows::core::HSTRING;
use windows::Foundation::TimeSpan;
use windows::Media::Editing::{BackgroundAudioTrack, MediaClip, MediaComposition, MediaTrimmingPreference};
use windows::Media::Transcoding::TranscodeFailureReason;
use windows::Storage::{CreationCollisionOption, StorageFile, StorageFolder};
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

fn fail(error: windows::core::Error) -> String {
    error.message().to_string()
}

fn storage_file(path: &Path) -> Result<StorageFile, String> {
    StorageFile::GetFileFromPathAsync(&HSTRING::from(path.as_os_str())).map_err(fail)?.join().map_err(fail)
}

const TICKS_PER_MS: i64 = 10_000;

fn ticks(milliseconds: u64) -> TimeSpan {
    TimeSpan { Duration: milliseconds as i64 * TICKS_PER_MS }
}

pub fn compose(segments: &[&Path], audio_tracks: &[&Path], output: &Path, width: u32, height: u32) -> Result<(), String> {
    let composition = new_composition()?;
    let clips = composition.Clips().map_err(fail)?;
    for segment in segments {
        let clip = MediaClip::CreateFromFileAsync(&storage_file(segment)?).map_err(fail)?.join().map_err(fail)?;
        clips.Append(&clip).map_err(fail)?;
    }
    let background_tracks = composition.BackgroundAudioTracks().map_err(fail)?;
    for audio_track in audio_tracks {
        let track = BackgroundAudioTrack::CreateFromFileAsync(&storage_file(audio_track)?).map_err(fail)?.join().map_err(fail)?;
        background_tracks.Append(&track).map_err(fail)?;
    }
    render(&composition, output, width, height)
}

// The edited video with each (source start, source end, output start) stretch of every audio track laid under it.
pub fn compose_with_clips(video: &Path, audio_tracks: &[&Path], clips: &[(u64, u64, u64)], output: &Path, width: u32, height: u32) -> Result<(), String> {
    let composition = new_composition()?;
    let clip = MediaClip::CreateFromFileAsync(&storage_file(video)?).map_err(fail)?.join().map_err(fail)?;
    composition.Clips().map_err(fail)?.Append(&clip).map_err(fail)?;
    let background_tracks = composition.BackgroundAudioTracks().map_err(fail)?;
    for audio_track in audio_tracks {
        let source = BackgroundAudioTrack::CreateFromFileAsync(&storage_file(audio_track)?).map_err(fail)?.join().map_err(fail)?;
        let original_ms = (source.OriginalDuration().map_err(fail)?.Duration / TICKS_PER_MS) as u64;
        for &(source_start_ms, source_end_ms, output_start_ms) in clips {
            if source_start_ms >= original_ms {
                continue;
            }
            let piece = source.Clone().map_err(fail)?;
            piece.SetTrimTimeFromStart(ticks(source_start_ms)).map_err(fail)?;
            piece.SetTrimTimeFromEnd(ticks(original_ms.saturating_sub(source_end_ms.min(original_ms)))).map_err(fail)?;
            piece.SetDelay(ticks(output_start_ms)).map_err(fail)?;
            background_tracks.Append(&piece).map_err(fail)?;
        }
    }
    render(&composition, output, width, height)
}

fn new_composition() -> Result<MediaComposition, String> {
    unsafe {
        let _ = RoInitialize(RO_INIT_MULTITHREADED);
    }
    MediaComposition::new().map_err(fail)
}

fn render(composition: &MediaComposition, output: &Path, width: u32, height: u32) -> Result<(), String> {
    let folder_path = output.parent().ok_or("Carpeta de destino inválida")?;
    let file_name = output.file_name().ok_or("Nombre de archivo inválido")?;
    let folder = StorageFolder::GetFolderFromPathAsync(&HSTRING::from(folder_path.as_os_str())).map_err(fail)?.join().map_err(fail)?;
    let file = folder
        .CreateFileAsync(&HSTRING::from(file_name), CreationCollisionOption::ReplaceExisting)
        .map_err(fail)?
        .join()
        .map_err(fail)?;
    // A `VideoEncodingQuality::Auto` profile fails here with MF_E_ATTRIBUTENOTFOUND; the composition's own one works.
    let profile = composition.CreateDefaultEncodingProfile().map_err(fail)?;
    let video = profile.Video().map_err(fail)?;
    video.SetWidth(width).map_err(fail)?;
    video.SetHeight(height).map_err(fail)?;
    let result = composition
        .RenderToFileWithProfileAsync(&file, MediaTrimmingPreference::Precise, &profile)
        .map_err(fail)?
        .join()
        .map_err(fail)?;
    if result != TranscodeFailureReason::None {
        return Err(format!("No se pudo armar el video ({result:?})"));
    }
    Ok(())
}
