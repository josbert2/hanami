// Links (the shortener): what the destination says about itself, to prefill a link's preview (og: title, description,
// image and its icon), and the QR of a short link as SVG in the chosen color. The logo in the middle goes on in the UI.

import QRCode from "qrcode";

const FETCH_TIMEOUT_MS = 6000;
const MAX_HTML = 512 * 1024;

const decodeEntities = (text) =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, decimal) => String.fromCodePoint(Number(decimal)))
    .replace(/&(amp|lt|gt|quot|apos|#39);/g, (entity) => ({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&#39;": "'" })[entity]);

const metaOf = (html, names) => {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    if (key && names.includes(key)) {
      const content = /content\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1];
      if (content) return decodeEntities(content.trim());
    }
  }
  return "";
};

/** { title, description, image, icon } of a page; empty strings when it can't be read. */
export const linkPreview = async (url) => {
  const target = new URL(url);
  if (!["http:", "https:"].includes(target.protocol)) throw Object.assign(new Error("Solo links http o https"), { status: 400 });
  const empty = { title: "", description: "", image: "", icon: `${target.origin}/favicon.ico` };
  const response = await fetch(target, { redirect: "follow", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), headers: { "User-Agent": "Mozilla/5.0 (compatible; LensLinks/1.0)", Accept: "text/html" } }).catch(() => null);
  if (!response?.ok || !(response.headers.get("content-type") ?? "").includes("html")) return empty;
  const html = (await response.text()).slice(0, MAX_HTML);
  const absolute = (value) => {
    try {
      return value ? new URL(value, response.url).href : "";
    } catch {
      return "";
    }
  };
  const iconHref = /<link\b[^>]*rel\s*=\s*["'][^"']*icon[^"']*["'][^>]*>/i.exec(html)?.[0];
  return {
    title: metaOf(html, ["og:title", "twitter:title"]) || decodeEntities(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() ?? ""),
    description: metaOf(html, ["og:description", "twitter:description", "description"]),
    image: absolute(metaOf(html, ["og:image", "og:image:url", "twitter:image"])),
    icon: absolute(iconHref ? /href\s*=\s*["']([^"']+)["']/i.exec(iconHref)?.[1] : "") || empty.icon,
  };
};

/** The QR as SVG. High error correction, so a logo can cover its middle. */
export const linkQr = (text, color = "#000000") =>
  QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "H", color: { dark: /^#[0-9a-f]{6}$/i.test(color) ? color : "#000000", light: "#ffffff" } });

// The destination's icon, fetched here so the UI can draw it on a canvas (QR download) without a cross-origin taint.
const icons = new Map();
const MAX_ICONS = 200;
export const linkIcon = async (url) => {
  const origin = new URL(url).origin;
  if (icons.has(origin)) return icons.get(origin);
  const { icon } = await linkPreview(url);
  const response = await fetch(icon, { redirect: "follow", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }).catch(() => null);
  const type = response?.headers.get("content-type") ?? "";
  const found = response?.ok && type.startsWith("image/") ? { type, bytes: Buffer.from(await response.arrayBuffer()) } : null;
  if (icons.size >= MAX_ICONS) icons.delete(icons.keys().next().value);
  icons.set(origin, found);
  return found;
};
