// @ts-nocheck
import type { GradientState } from './types';

const PREFIX = '1.';

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

function toB64url(b: Uint8Array) {
  // Por bloques: con payloads grandes, fromCharCode(...b) supera el máximo de argumentos.
  let bin = '';
  for (let i = 0; i < b.length; i += 0x2000) bin += String.fromCharCode(...b.subarray(i, i + 0x2000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Link con el estado comprimido. La imagen subida no viaja en el link (sería enorme). */
export async function shareUrl(state: GradientState) {
  const { image, ...rest } = state;
  const payload = { ...rest, image: { ...image, src: null } };
  const packed = await pipe(new TextEncoder().encode(JSON.stringify(payload)), new CompressionStream('deflate-raw'));
  const url = new URL(location.href);
  url.search = '';
  url.searchParams.set('g', PREFIX + toB64url(packed));
  return url.toString();
}

export async function readSharedState(): Promise<GradientState | null> {
  const g = new URLSearchParams(location.search).get('g');
  if (!g?.startsWith(PREFIX)) return null;
  try {
    const bytes = await pipe(fromB64url(g.slice(PREFIX.length)), new DecompressionStream('deflate-raw'));
    return JSON.parse(new TextDecoder().decode(bytes)) as GradientState;
  } catch {
    return null;
  }
}
