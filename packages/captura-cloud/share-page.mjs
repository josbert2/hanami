// The public page of a share link: the image or video, its title, when it was shared and how many times it was seen,
// plus download and copy-link buttons. Self-contained (no external assets) and light or dark like the visitor's system.
const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

const dateFormatter = new Intl.DateTimeFormat("es", { day: "numeric", month: "long", year: "numeric" });

const STYLES = `
  :root { color-scheme: light dark; --bg: #f4f4f5; --card: #ffffff; --text: #18181b; --muted: #71717a; --line: #e4e4e7; --primary: #00a6f4; --primary-hover: #00bcff; }
  @media (prefers-color-scheme: dark) { :root { --bg: #09090b; --card: #18181b; --text: #fafafa; --muted: #a1a1aa; --line: #27272a; } }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; background: var(--bg); color: var(--text); font: 15px/1.5 "Segoe UI", system-ui, -apple-system, sans-serif; }
  header, main, footer { max-width: 1200px; margin: 0 auto; padding: 0 16px; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-top: 20px; padding-bottom: 16px; }
  .brand { display: flex; align-items: center; gap: 8px; font-weight: 600; color: var(--text); text-decoration: none; }
  .brand-mark { width: 22px; height: 22px; border-radius: 6px; background: var(--primary); display: grid; place-items: center; }
  .brand-mark::after { content: ""; width: 8px; height: 8px; border-radius: 50%; background: #fff; }
  .actions { display: flex; gap: 8px; }
  .button { display: inline-flex; align-items: center; height: 36px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--line); background: var(--card); color: var(--text); font: inherit; font-weight: 600; text-decoration: none; cursor: pointer; }
  .button.primary { background: var(--primary); border-color: var(--primary); color: #fff; }
  .button.primary:hover { background: var(--primary-hover); }
  h1 { margin: 0; font-size: 22px; line-height: 1.25; overflow-wrap: anywhere; }
  .meta { margin: 4px 0 16px; color: var(--muted); font-size: 14px; }
  .media { border-radius: 16px; overflow: hidden; border: 1px solid var(--line); background: var(--card); }
  .media img, .media video { display: block; width: 100%; height: auto; max-height: 80vh; object-fit: contain; background: #000; }
  .media img { background: repeating-conic-gradient(var(--line) 0% 25%, transparent 0% 50%) 50% / 16px 16px; }
  footer { padding-top: 24px; padding-bottom: 32px; color: var(--muted); font-size: 13px; }
  @media (max-width: 560px) { header { flex-wrap: wrap; } h1 { font-size: 19px; } }
`;

const page = ({ title, head = "", body }) => `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
${head}
<style>${STYLES}</style>
</head>
<body>
<header><span class="brand"><span class="brand-mark"></span>Captura</span>${body.actions ?? ""}</header>
<main>${body.main}</main>
<footer>Compartido con Captura</footer>
${body.script ?? ""}
</body>
</html>`;

export const renderSharePage = (share) => {
  const isVideo = share.kind === "recording";
  const viewsLabel = share.views === 1 ? "1 vista" : `${share.views} vistas`;
  const head = [
    `<meta property="og:title" content="${escapeHtml(share.title)}">`,
    `<meta property="og:url" content="${escapeHtml(share.url)}">`,
    `<meta property="og:site_name" content="Captura">`,
    isVideo
      ? `<meta property="og:type" content="video.other"><meta property="og:video" content="${escapeHtml(share.fileUrl)}"><meta property="og:video:type" content="video/mp4"><meta name="twitter:card" content="player">`
      : `<meta property="og:type" content="website"><meta property="og:image" content="${escapeHtml(share.fileUrl)}"><meta name="twitter:card" content="summary_large_image">`,
    share.width ? `<meta property="og:${isVideo ? "video" : "image"}:width" content="${share.width}"><meta property="og:${isVideo ? "video" : "image"}:height" content="${share.height}">` : "",
  ].join("\n");
  const media = isVideo
    ? `<video src="${escapeHtml(share.fileUrl)}" controls playsinline preload="metadata"></video>`
    : `<img src="${escapeHtml(share.fileUrl)}" alt="${escapeHtml(share.title)}">`;
  return page({
    title: `${share.title} · Captura`,
    head,
    body: {
      actions: `<div class="actions"><button class="button" id="copy-link" type="button">Copiar enlace</button><a class="button primary" href="${escapeHtml(share.downloadUrl)}">Descargar</a></div>`,
      main: `<h1>${escapeHtml(share.title)}</h1><p class="meta">${escapeHtml(dateFormatter.format(new Date(share.createdAt)))} · ${viewsLabel}</p><div class="media">${media}</div>`,
      script: `<script>document.getElementById("copy-link").addEventListener("click", (event) => { navigator.clipboard.writeText(${JSON.stringify(share.url)}).then(() => { event.target.textContent = "Enlace copiado"; setTimeout(() => { event.target.textContent = "Copiar enlace"; }, 2000); }); });</script>`,
    },
  });
};

export const renderNotFound = () =>
  page({
    title: "No encontrado · Captura",
    body: { main: `<h1>Este enlace no existe</h1><p class="meta">Puede que quien lo compartió lo haya quitado.</p>` },
  });
