/* Pasting images in the Linux desktop app: WebKitGTK gives the page an empty
   clipboard for bitmaps, so the shell reads the system clipboard and hands
   the image over (desktop/src-tauri/src/clipboard.rs). Browsers and the other
   platforms deliver pasted files themselves and never take this path. */

type Bridge = {
  __DOOP_CLIPBOARD_IMAGE__?: boolean
  __TAURI__?: { core: { invoke: <T>(command: string, args?: Record<string, unknown>) => Promise<T> } }
}
const bridge = globalThis as Bridge

/** True when the shell may hold an image this paste did not carry. Callers
 *  must not cancel the paste for it: WebKitGTK can also report text pastes
 *  as empty, and the text has to land anyway. */
export function shouldAskShell(data: DataTransfer | null): boolean {
  if (bridge.__DOOP_CLIPBOARD_IMAGE__ !== true || !bridge.__TAURI__?.core) return false
  return !data?.files.length
}

/** The clipboard's image read through the shell, or null when it holds none. */
export async function shellClipboardImage(): Promise<File | null> {
  const raw = await bridge.__TAURI__!.core.invoke<ArrayBuffer>('clipboard_image')
  const bytes = new Uint8Array(raw)
  const nl = bytes.indexOf(10)
  if (nl <= 0) return null
  const type = new TextDecoder().decode(bytes.subarray(0, nl))
  if (!type.startsWith('image/')) return null
  const ext = type.split('/')[1]!.replace('svg+xml', 'svg').replace('jpeg', 'jpg')
  return new File([bytes.subarray(nl + 1)], `pegado.${ext}`, { type })
}
