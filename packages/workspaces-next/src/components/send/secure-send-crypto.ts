// Enviar: el contenido se cifra acá con una llave nueva (AES-GCM de 256 bits). Al servidor van el texto cifrado y las
// opciones; la llave viaja solo en el #fragmento del link, que los navegadores nunca mandan.

export type SendKind = "text" | "url" | "secret" | "env" | "file";

export interface SendItem {
  v: 2;
  kind: SendKind;
  title: string;
  text?: string;
  url?: string;
  site?: string;
  username?: string;
  password?: string;
  note?: string;
  file?: { name: string; type: string; size: number; iv: string };
}

export const base64url = (bytes: Uint8Array) => {
  let text = "";
  for (let index = 0; index < bytes.length; index += 0x8000) text += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export const sealSend = async (item: SendItem, file?: Blob) => {
  const key = crypto.getRandomValues(new Uint8Array(32));
  const aes = await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt"]);
  const seal = async (bytes: BufferSource) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return { iv: base64url(iv), bytes: new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, bytes)) };
  };
  const fileCipher = file ? await seal(await file.arrayBuffer()) : null;
  const sealed = await seal(new TextEncoder().encode(JSON.stringify(fileCipher && item.file ? { ...item, file: { ...item.file, iv: fileCipher.iv } } : item)));
  return { keyText: base64url(key), data: { v: 2, iv: sealed.iv, ciphertext: base64url(sealed.bytes) }, fileBytes: fileCipher?.bytes ?? null };
};
