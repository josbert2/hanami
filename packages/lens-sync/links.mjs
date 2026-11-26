// Links: the account's short links (like Dub). sync.josbert.dev/l/<slug> redirects to the destination and counts the
// click; with a custom preview, the bots that build link cards (WhatsApp, Slack, X…) get a page with those og: tags
// instead. A link can expire and ask for a password. Envíos are shortened too: their destination has no key and the
// short link carries it after the #, which browsers keep across the redirect, so the server still never sees it.

import { randomBytes } from "node:crypto";

const SLUG = /^[A-Za-z0-9_-]{3,64}$/;
const RANDOM_SLUG_LENGTH = 7;
const SLUG_ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_URL = 4000;
const MAX_TAGS = 12;
const STATS_DAYS = 30;
const DAY_MS = 86_400_000;
const BOTS = /bot|crawler|spider|facebookexternalhit|whatsapp|slack|discord|telegram|linkedin|twitter|embedly|preview|skype|vkshare|pinterest/i;
const QR_COLOR = /^#[0-9a-fA-F]{6}$/;

export const LINKS_SCHEMA = [
  // id is the slug, case-sensitive (utf8mb4_bin) so «abc» and «ABC» are two links.
  `CREATE TABLE IF NOT EXISTS links (id VARCHAR(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY, user_id VARCHAR(16) NOT NULL, url TEXT NOT NULL, kind VARCHAR(16) NOT NULL DEFAULT 'url', tags VARCHAR(1000) NOT NULL DEFAULT '[]', comments TEXT NULL, title VARCHAR(300) NULL, description VARCHAR(600) NULL, image TEXT NULL, qr_color CHAR(7) NOT NULL DEFAULT '#000000', qr_logo TINYINT(1) NOT NULL DEFAULT 1, password_hash VARCHAR(200) NULL, expires_at BIGINT NULL, clicks INT NOT NULL DEFAULT 0, last_click_at BIGINT NULL, created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL, INDEX links_user (user_id))`,
  `CREATE TABLE IF NOT EXISTS link_clicks (link_id VARCHAR(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL, at BIGINT NOT NULL, referer VARCHAR(191) NULL, device VARCHAR(16) NOT NULL, INDEX link_clicks_link (link_id, at))`,
];

const escapeHtml = (text) => String(text ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

const page = (title, body, head = "") => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title>${head}<style>
body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#0b0b0d;color:#f5f5f4;font:14px/1.5 Inter,system-ui,sans-serif}
main{width:min(360px,calc(100% - 40px));display:grid;gap:12px}h1{margin:0;font-size:18px;font-weight:600;text-wrap:balance}p{margin:0;color:rgba(245,245,244,.6);text-wrap:pretty}
form{display:grid;gap:8px}input{height:38px;padding:0 12px;border:1px solid rgba(255,255,255,.12);border-radius:10px;background:#141414;color:inherit;font:inherit}
button{height:38px;border:0;border-radius:999px;background:#f5f5f4;color:#111;font:600 13px Inter,system-ui,sans-serif;cursor:pointer}.err{color:#f08a8a}</style></head><body><main>${body}</main></body></html>`;

const sendHtml = (response, status, html) => {
  response.writeHead(status, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
  response.end(html);
};

const readForm = (request) =>
  new Promise((resolveForm, rejectForm) => {
    let text = "";
    request.on("data", (chunk) => {
      text += chunk;
      if (text.length > 4000) request.destroy();
    });
    request.on("end", () => resolveForm(new URLSearchParams(text)));
    request.on("error", rejectForm);
  });

const randomSlug = () => Array.from(randomBytes(RANDOM_SLUG_LENGTH), (byte) => SLUG_ALPHABET[byte % SLUG_ALPHABET.length]).join("");

const cleanUrl = (value, HttpError) => {
  const text = String(value ?? "").trim();
  let parsed;
  try {
    parsed = new URL(text);
  } catch {
    throw new HttpError(400, "Ese link no es válido");
  }
  if (!["http:", "https:"].includes(parsed.protocol)) throw new HttpError(400, "Solo links http o https");
  if (text.length > MAX_URL) throw new HttpError(400, "El link es demasiado largo");
  return text;
};

const cleanTags = (value) =>
  [...new Set((Array.isArray(value) ? value : []).map((tag) => String(tag).trim().slice(0, 40)).filter(Boolean))].slice(0, MAX_TAGS);

const optionalText = (value, max) => {
  const text = String(value ?? "").trim();
  return text ? text.slice(0, max) : null;
};

const rowToLink = (row) => ({
  id: row.id,
  url: row.url,
  kind: row.kind,
  tags: JSON.parse(row.tags || "[]"),
  comments: row.comments ?? "",
  title: row.title ?? "",
  description: row.description ?? "",
  image: row.image ?? "",
  qrColor: row.qr_color,
  qrLogo: Boolean(row.qr_logo),
  hasPassword: Boolean(row.password_hash),
  expiresAt: row.expires_at === null ? null : Number(row.expires_at),
  clicks: Number(row.clicks),
  lastClickAt: row.last_click_at === null ? null : Number(row.last_click_at),
  createdAt: Number(row.created_at),
  updatedAt: Number(row.updated_at),
});

export const createLinks = ({ pool, HttpError, sendJson, readJson, hashPassword, verifyPassword, clientAddress, isLockedOut, noteFailure }) => {
  const recordClick = (link, request) => {
    const referer = (() => {
      try {
        return new URL(request.headers.referer ?? "").host.slice(0, 191) || null;
      } catch {
        return null;
      }
    })();
    const device = /mobile|android|iphone|ipad/i.test(request.headers["user-agent"] ?? "") ? "movil" : "escritorio";
    const now = Date.now();
    void pool.query("UPDATE links SET clicks = clicks + 1, last_click_at = ? WHERE id = ?", [now, link.id]);
    void pool.query("INSERT INTO link_clicks (link_id, at, referer, device) VALUES (?, ?, ?, ?)", [link.id, now, referer, device]);
  };

  const redirect = (response, url) => {
    response.writeHead(302, { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
    response.end();
  };

  // The preview bots read: og:/twitter: tags with the custom title, description and image, and a refresh for anyone else.
  const previewPage = (link) =>
    page(
      link.title || "Link",
      `<p>Redirigiendo…</p>`,
      [
        `<meta property="og:title" content="${escapeHtml(link.title)}">`,
        link.description ? `<meta property="og:description" content="${escapeHtml(link.description)}"><meta name="description" content="${escapeHtml(link.description)}">` : "",
        link.image ? `<meta property="og:image" content="${escapeHtml(link.image)}"><meta name="twitter:image" content="${escapeHtml(link.image)}">` : "",
        `<meta name="twitter:card" content="${link.image ? "summary_large_image" : "summary"}"><meta name="twitter:title" content="${escapeHtml(link.title)}">`,
        `<meta http-equiv="refresh" content="0;url=${escapeHtml(link.url)}">`,
      ].join(""),
    );

  // The password form posts back to the same short link with the page's #fragment, so an envío's key survives.
  const passwordPage = (id, failed) =>
    page(
      "Link con contraseña",
      `<h1>Este link pide una contraseña</h1><p>Escríbela para seguir.</p><form method="post" id="f" action="/l/${escapeHtml(id)}"><input type="password" name="password" autocomplete="off" autofocus required aria-label="Contraseña">${
        failed ? '<p class="err">No es esa.</p>' : ""
      }<button type="submit">Seguir</button></form><script>document.getElementById("f").action+=location.hash</script>`,
    );

  /** sync.josbert.dev/l/<slug>: public. */
  const open = async (request, response, slug) => {
    const method = request.method ?? "GET";
    const [[row]] = SLUG.test(slug ?? "") ? await pool.query("SELECT * FROM links WHERE id = ?", [slug]) : [[]];
    if (!row) return sendHtml(response, 404, page("No existe", "<h1>Este link no existe</h1><p>Revisa que esté bien copiado.</p>"));
    const link = { ...rowToLink(row), url: row.url, passwordHash: row.password_hash };
    if (link.expiresAt !== null && link.expiresAt < Date.now()) return sendHtml(response, 410, page("Venció", "<h1>Este link venció</h1><p>Pídele uno nuevo a quien te lo mandó.</p>"));
    const isBot = BOTS.test(request.headers["user-agent"] ?? "");
    if (link.passwordHash) {
      if (method !== "POST") return sendHtml(response, 200, passwordPage(slug, false));
      const address = clientAddress(request);
      if (isLockedOut(address)) return sendHtml(response, 429, page("Espera", "<h1>Demasiados intentos</h1><p>Prueba de nuevo en un rato.</p>"));
      const password = (await readForm(request)).get("password") ?? "";
      if (!(await verifyPassword(password, link.passwordHash))) {
        noteFailure(address);
        return sendHtml(response, 401, passwordPage(slug, true));
      }
      recordClick(link, request);
      response.writeHead(303, { Location: link.url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
      return response.end();
    }
    if (isBot && (link.title || link.description || link.image)) return sendHtml(response, 200, previewPage(link));
    if (!isBot) recordClick(link, request);
    return redirect(response, link.url);
  };

  const fieldsFrom = async (body) => ({
    url: body.url === undefined ? undefined : cleanUrl(body.url, HttpError),
    tags: body.tags === undefined ? undefined : JSON.stringify(cleanTags(body.tags)),
    comments: body.comments === undefined ? undefined : optionalText(body.comments, 5000),
    title: body.title === undefined ? undefined : optionalText(body.title, 300),
    description: body.description === undefined ? undefined : optionalText(body.description, 600),
    image: body.image === undefined ? undefined : body.image ? cleanUrl(body.image, HttpError) : null,
    qr_color: body.qrColor === undefined ? undefined : QR_COLOR.test(body.qrColor) ? body.qrColor : "#000000",
    qr_logo: body.qrLogo === undefined ? undefined : body.qrLogo ? 1 : 0,
    expires_at: body.expiresAt === undefined ? undefined : body.expiresAt === null ? null : Number(body.expiresAt) || null,
    // A string sets it, null removes it, missing leaves it.
    password_hash: body.password === undefined ? undefined : body.password ? await hashPassword(String(body.password)) : null,
  });

  const defined = (fields) => Object.entries(fields).filter(([, value]) => value !== undefined);

  const stats = async (id) => {
    const since = Date.now() - STATS_DAYS * DAY_MS;
    const [clicks] = await pool.query("SELECT at, referer, device FROM link_clicks WHERE link_id = ? AND at >= ?", [id, since]);
    const days = Array.from({ length: STATS_DAYS }, () => 0);
    const tally = (key) => Object.entries(clicks.reduce((counts, click) => ({ ...counts, [click[key] ?? "directo"]: (counts[click[key] ?? "directo"] ?? 0) + 1 }), {})).sort((first, second) => second[1] - first[1]);
    for (const click of clicks) {
      const index = STATS_DAYS - 1 - Math.floor((Date.now() - Number(click.at)) / DAY_MS);
      if (index >= 0) days[index] += 1;
    }
    return { days, referers: tally("referer").slice(0, 8), devices: tally("device") };
  };

  /** /v1/links…: the account's links. */
  const account = async (request, response, device, parts) => {
    const method = request.method ?? "GET";
    const owned = async (id) => {
      const [[row]] = await pool.query("SELECT * FROM links WHERE id = ? AND user_id = ?", [id, device.user_id]);
      if (!row) throw new HttpError(404, "Ese link no existe");
      return row;
    };
    if (!parts[2] && method === "GET") {
      const [rows] = await pool.query("SELECT * FROM links WHERE user_id = ? ORDER BY created_at DESC", [device.user_id]);
      return sendJson(response, 200, { links: rows.map(rowToLink) });
    }
    if (!parts[2] && method === "POST") {
      const body = await readJson(request);
      const wanted = String(body.slug ?? "").trim();
      if (wanted && !SLUG.test(wanted)) throw new HttpError(400, "El nombre corto lleva de 3 a 64 letras, números, - o _");
      const fields = await fieldsFrom({ ...body, url: body.url ?? "" });
      const now = Date.now();
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const id = wanted || randomSlug();
        const entries = defined({ ...fields, kind: body.kind === "envio" ? "envio" : "url" });
        try {
          await pool.query(`INSERT INTO links (id, user_id, created_at, updated_at, ${entries.map(([key]) => key).join(", ")}) VALUES (?, ?, ?, ?, ${entries.map(() => "?").join(", ")})`, [id, device.user_id, now, now, ...entries.map(([, value]) => value)]);
          return sendJson(response, 200, { link: rowToLink(await owned(id)) });
        } catch (error) {
          if (error.code !== "ER_DUP_ENTRY") throw error;
          if (wanted) throw new HttpError(409, `«${wanted}» ya está ocupado`);
        }
      }
      throw new HttpError(500, "No pude inventar un nombre libre");
    }
    if (parts[2] && method === "GET") {
      const row = await owned(parts[2]);
      return sendJson(response, 200, { link: rowToLink(row), stats: await stats(row.id) });
    }
    if (parts[2] && method === "PATCH") {
      await owned(parts[2]);
      const entries = defined(await fieldsFrom(await readJson(request)));
      if (entries.length) await pool.query(`UPDATE links SET ${entries.map(([key]) => `${key} = ?`).join(", ")}, updated_at = ? WHERE id = ? AND user_id = ?`, [...entries.map(([, value]) => value), Date.now(), parts[2], device.user_id]);
      return sendJson(response, 200, { link: rowToLink(await owned(parts[2])) });
    }
    if (parts[2] && method === "DELETE") {
      await owned(parts[2]);
      await pool.query("DELETE FROM links WHERE id = ? AND user_id = ?", [parts[2], device.user_id]);
      await pool.query("DELETE FROM link_clicks WHERE link_id = ?", [parts[2]]);
      return sendJson(response, 200, { ok: true });
    }
    throw new HttpError(404, "No existe");
  };

  return { open, account };
};
