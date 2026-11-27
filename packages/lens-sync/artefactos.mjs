// Artefactos publicados: la página ya armada de un artefacto de Workspaces (artefactos.mjs del servidor local) queda en
// sync.josbert.dev/a/<id> para abrirla desde cualquier lado. El id es al azar y no se lista en ninguna parte: lo ve
// quien tenga el link. Se sirve con CSP sandbox, así su código corre en un origen opaco y no toca las cookies ni la
// API de este dominio.

import { randomBytes } from "node:crypto";

const PUBLIC_ID = /^[A-Za-z0-9]{10,32}$/;
const LOCAL_ID = /^[a-z0-9-]{1,80}$/;
const PUBLIC_ID_LENGTH = 12;
const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_HTML_BYTES = 5 * 1024 * 1024;
const SANDBOX = "sandbox allow-scripts allow-forms allow-modals allow-popups allow-downloads";

export const ARTEFACTOS_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS artefactos (id VARCHAR(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PRIMARY KEY, user_id VARCHAR(16) NOT NULL, local_id VARCHAR(80) NOT NULL, titulo VARCHAR(300) NOT NULL, html MEDIUMTEXT NOT NULL, version INT NOT NULL DEFAULT 1, views INT NOT NULL DEFAULT 0, created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL, UNIQUE KEY artefactos_local (user_id, local_id))`,
];

const publicId = () => Array.from(randomBytes(PUBLIC_ID_LENGTH), (byte) => ALPHABET[byte % ALPHABET.length]).join("");
const rowToArtefacto = (row) => ({ id: row.id, localId: row.local_id, titulo: row.titulo, version: row.version, views: row.views, createdAt: Number(row.created_at), updatedAt: Number(row.updated_at) });

export const createArtefactos = ({ pool, HttpError, sendJson, readJson }) => {
  /** /a/<id>: la página del artefacto, pública para quien tenga el link. */
  const open = async (request, response, id) => {
    const [[row]] = PUBLIC_ID.test(id) ? await pool.query("SELECT html FROM artefactos WHERE id = ?", [id]) : [[]];
    if (!row) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
      return response.end("Este artefacto no existe o ya no está publicado.");
    }
    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": SANDBOX,
      "Cache-Control": "no-cache",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    });
    if (request.method === "HEAD") return response.end();
    response.end(row.html);
    await pool.query("UPDATE artefactos SET views = views + 1 WHERE id = ?", [id]).catch(() => {});
  };

  /** /v1/artefactos…: publicar (PUT con el id local), listar y dejar de publicar. */
  const account = async (request, response, device, parts) => {
    const method = request.method ?? "GET";
    if (!parts[2] && method === "GET") {
      const [rows] = await pool.query("SELECT id, local_id, titulo, version, views, created_at, updated_at FROM artefactos WHERE user_id = ? ORDER BY updated_at DESC", [device.user_id]);
      return sendJson(response, 200, { artefactos: rows.map(rowToArtefacto) });
    }
    const localId = decodeURIComponent(parts[2] ?? "");
    if (!LOCAL_ID.test(localId)) throw new HttpError(400, "Id de artefacto no válido");
    if (!parts[3] && method === "PUT") {
      const body = await readJson(request);
      const html = String(body.html ?? "");
      if (!html.trim()) throw new HttpError(400, "El artefacto está vacío");
      if (Buffer.byteLength(html) > MAX_HTML_BYTES) throw new HttpError(413, "El artefacto pesa más de 5 MB");
      const titulo = String(body.titulo ?? "").trim().slice(0, 300) || "Artefacto";
      const version = Number.isInteger(body.version) && body.version > 0 ? body.version : 1;
      const now = Date.now();
      const [[existing]] = await pool.query("SELECT id FROM artefactos WHERE user_id = ? AND local_id = ?", [device.user_id, localId]);
      const id = existing?.id ?? publicId();
      if (existing) await pool.query("UPDATE artefactos SET titulo = ?, html = ?, version = ?, updated_at = ? WHERE id = ?", [titulo, html, version, now, id]);
      else await pool.query("INSERT INTO artefactos (id, user_id, local_id, titulo, html, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [id, device.user_id, localId, titulo, html, version, now, now]);
      const [[row]] = await pool.query("SELECT id, local_id, titulo, version, views, created_at, updated_at FROM artefactos WHERE id = ?", [id]);
      return sendJson(response, existing ? 200 : 201, rowToArtefacto(row));
    }
    if (!parts[3] && method === "DELETE") {
      await pool.query("DELETE FROM artefactos WHERE user_id = ? AND local_id = ?", [device.user_id, localId]);
      return sendJson(response, 200, { ok: true });
    }
    throw new HttpError(404, "No existe");
  };

  return { open, account };
};
