// ── Text capture ─────────────────────────────────────────────────────────────────────────────────────────────────────
// Windows' own OCR (Windows.Media.Ocr), in the languages of the user's profile: offline and with nothing to install.
use image::RgbaImage;

#[cfg(windows)]
pub fn recognize(image: &RgbaImage) -> Result<String, String> {
    use windows::Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap};
    use windows::Media::Ocr::OcrEngine;
    use windows::Storage::Streams::DataWriter;
    use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

    let fail = |error: windows::core::Error| error.message().to_string();
    unsafe {
        let _ = RoInitialize(RO_INIT_MULTITHREADED);
    }
    let mut bgra = image.as_raw().clone();
    for pixel in bgra.chunks_exact_mut(4) {
        pixel.swap(0, 2);
    }
    let writer = DataWriter::new().map_err(fail)?;
    writer.WriteBytes(&bgra).map_err(fail)?;
    let buffer = writer.DetachBuffer().map_err(fail)?;
    let bitmap = SoftwareBitmap::CreateCopyFromBuffer(&buffer, BitmapPixelFormat::Bgra8, image.width() as i32, image.height() as i32)
        .map_err(fail)?;
    let engine = OcrEngine::TryCreateFromUserProfileLanguages().map_err(fail)?;
    let result = engine.RecognizeAsync(&bitmap).map_err(fail)?.join().map_err(fail)?;
    let mut lines = Vec::new();
    for line in result.Lines().map_err(fail)? {
        lines.push(line.Text().map_err(fail)?.to_string());
    }
    Ok(lines.join("\n"))
}

#[cfg(not(windows))]
pub fn recognize(_image: &RgbaImage) -> Result<String, String> {
    Err("El reconocimiento de texto todavía no está disponible en este sistema".into())
}
