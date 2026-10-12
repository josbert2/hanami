// Puts files on the Windows clipboard (CF_HDROP), so a recording can be pasted into a chat or a folder like a copied
// file. Tauri's clipboard plugin only does text and images.
use std::os::windows::ffi::OsStrExt;
use std::path::Path;

use windows::Win32::Foundation::{HANDLE, HGLOBAL};
use windows::Win32::System::DataExchange::{CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData};
use windows::Win32::System::Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE};
use windows::Win32::System::Ole::CF_HDROP;
use windows::Win32::UI::Shell::DROPFILES;

pub fn copy_file(path: &Path) -> Result<(), String> {
    // A DROPFILES list ends with two NULs: one after the (only) path and one closing the list.
    let wide_path: Vec<u16> = path.as_os_str().encode_wide().chain([0, 0]).collect();
    let header_size = std::mem::size_of::<DROPFILES>();
    let total_size = header_size + wide_path.len() * 2;
    unsafe {
        let memory: HGLOBAL = GlobalAlloc(GMEM_MOVEABLE, total_size).map_err(|error| error.message().to_string())?;
        let pointer = GlobalLock(memory) as *mut u8;
        if pointer.is_null() {
            return Err("No se pudo preparar el portapapeles".into());
        }
        let header = DROPFILES { pFiles: header_size as u32, fWide: true.into(), ..Default::default() };
        std::ptr::write(pointer as *mut DROPFILES, header);
        std::ptr::copy_nonoverlapping(wide_path.as_ptr() as *const u8, pointer.add(header_size), wide_path.len() * 2);
        let _ = GlobalUnlock(memory);
        OpenClipboard(None).map_err(|error| error.message().to_string())?;
        let _ = EmptyClipboard();
        let result = SetClipboardData(CF_HDROP.0 as u32, Some(HANDLE(memory.0)));
        let _ = CloseClipboard();
        result.map(|_| ()).map_err(|error| error.message().to_string())
    }
}
