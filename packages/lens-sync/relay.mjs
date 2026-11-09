// Live relay between an account's PCs and its phones, so the phone app works from anywhere with the account instead of
// pairing on the same network. Nothing here is stored: it only lives while the connections do.
//
//   PC     GET  /v1/live/pc                    SSE: what the phones ask for ("call"), and how many phones listen ("phones",
//                                              with push: true when the account has push tokens, so the PC keeps sending
//                                              a summary of its events for the notifications even with no phone listening)
//   PC     POST /v1/live/pc/events             {events}: its Workspaces live events, forwarded to the account's phones
//   PC     POST /v1/live/pc/reply              {id, status, contentType, body}: the answer to a call (body in base64)
//   phone  GET  /v1/live/phone                 SSE: "hello" with the PCs online, then "pc" (online/offline) and "event"
//   phone  ANY  /v1/live/pcs/:pcId/api/...     forwarded to that PC's local Workspaces API and answered as it answered
//
// Events from the PCs also feed the push notifications (push.mjs), when there is one.
// The PC decides what a phone may call (the same allowlist as its LAN phone server), so this server can't widen it.
import { randomUUID } from "node:crypto";

const HEARTBEAT_MS = 25_000;
const CALL_TIMEOUT_MS = 20_000;
// The phone sends images (base64) with its messages.
const MAX_CALL_BODY_BYTES = 16 * 1024 * 1024;
const MAX_REPLY_BODY_BYTES = 8 * 1024 * 1024;

const openStream = (response) => {
  response.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-store",
    Connection: "keep-alive",
    // nginx would otherwise hold the stream in its buffer.
    "X-Accel-Buffering": "no",
  });
  response.write(": hola\n\n");
};
const writeEvent = (response, payload) => response.write(`data: ${JSON.stringify(payload)}\n\n`);

export const createRelay = ({ authenticate, readJson, sendJson, HttpError, push = null, log = (line) => console.error(line) }) => {
  const pcsById = new Map();
  const phonesByUser = new Map();
  const pendingCalls = new Map();

  const phonesOf = (userId) => phonesByUser.get(userId) ?? new Set();
  const onlinePcsOf = (userId) => [...pcsById.values()].filter((pc) => pc.userId === userId).map((pc) => ({ id: pc.id, name: pc.name, since: pc.since }));
  const tellPhones = (userId, payload) => {
    for (const phone of phonesOf(userId)) writeEvent(phone, payload);
  };
  const phonesMessage = async (userId) => ({ type: "phones", count: phonesOf(userId).size, push: Boolean(await push?.wanted(userId).catch(() => false)) });
  const tellPcsHowManyPhones = async (userId) => {
    if (![...pcsById.values()].some((pc) => pc.userId === userId)) return;
    const message = await phonesMessage(userId);
    for (const pc of pcsById.values()) if (pc.userId === userId) writeEvent(pc.stream, message);
  };
  push?.onChange((userId) => void tellPcsHowManyPhones(userId));
  const keepAlive = (request, response, onClose) => {
    const heartbeat = setInterval(() => response.write(`event: ping\ndata: ${Date.now()}\n\n`), HEARTBEAT_MS);
    request.on("close", () => {
      clearInterval(heartbeat);
      onClose();
    });
  };

  const readRawBody = (request) =>
    new Promise((resolveBody, rejectBody) => {
      const chunks = [];
      let size = 0;
      request.on("data", (chunk) => {
        size += chunk.length;
        if (size > MAX_CALL_BODY_BYTES) {
          request.destroy();
          return rejectBody(new HttpError(413, "Demasiado grande"));
        }
        chunks.push(chunk);
      });
      request.on("end", () => resolveBody(Buffer.concat(chunks)));
      request.on("error", rejectBody);
    });

  const connectPc = (request, response, device) => {
    // A PC that reconnects replaces its old stream (and the calls waiting on it fail fast).
    const previous = pcsById.get(device.id);
    if (previous) previous.stream.end();
    const pc = { id: device.id, userId: device.user_id, name: device.name, since: Date.now(), stream: response };
    pcsById.set(device.id, pc);
    openStream(response);
    void phonesMessage(device.user_id).then((message) => pcsById.get(device.id) === pc && writeEvent(response, message));
    tellPhones(device.user_id, { type: "pc", pc: { id: pc.id, name: pc.name, since: pc.since }, online: true });
    keepAlive(request, response, () => {
      if (pcsById.get(device.id) !== pc) return;
      pcsById.delete(device.id);
      for (const [callId, call] of pendingCalls) {
        if (call.pcId !== device.id) continue;
        pendingCalls.delete(callId);
        call.settle({ status: 503, contentType: "application/json", body: Buffer.from(JSON.stringify({ error: "Esa PC se desconectó" })) });
      }
      tellPhones(device.user_id, { type: "pc", pc: { id: pc.id, name: pc.name }, online: false });
    });
  };

  const connectPhone = (request, response, device) => {
    const phones = phonesOf(device.user_id);
    phones.add(response);
    phonesByUser.set(device.user_id, phones);
    openStream(response);
    writeEvent(response, { type: "hello", pcs: onlinePcsOf(device.user_id) });
    tellPcsHowManyPhones(device.user_id);
    keepAlive(request, response, () => {
      phones.delete(response);
      if (!phones.size) phonesByUser.delete(device.user_id);
      tellPcsHowManyPhones(device.user_id);
    });
  };

  const forwardCall = async (request, response, device, pcId, apiPath) => {
    const pc = pcsById.get(pcId);
    if (!pc || pc.userId !== device.user_id) throw new HttpError(503, "Esa PC no está conectada");
    const body = ["POST", "PATCH", "PUT", "DELETE"].includes(request.method) ? await readRawBody(request) : Buffer.alloc(0);
    const callId = randomUUID();
    const answer = await new Promise((settle) => {
      const timer = setTimeout(() => {
        pendingCalls.delete(callId);
        settle({ status: 504, contentType: "application/json", body: Buffer.from(JSON.stringify({ error: "La PC no respondió a tiempo" })) });
      }, CALL_TIMEOUT_MS);
      pendingCalls.set(callId, {
        pcId,
        settle: (result) => {
          clearTimeout(timer);
          settle(result);
        },
      });
      writeEvent(pc.stream, { type: "call", id: callId, method: request.method, path: apiPath, body: body.length ? body.toString("utf8") : null, from: device.name });
    });
    response.writeHead(answer.status, { "Content-Type": answer.contentType || "application/octet-stream", "Cache-Control": "no-store" });
    response.end(answer.body);
  };

  // Returns true when it handled the request.
  const handle = async (request, response, parts, url) => {
    if (parts[1] !== "live") return false;
    const device = await authenticate(request);
    const method = request.method ?? "GET";

    if (parts[2] === "pc" && !parts[3] && method === "GET") {
      connectPc(request, response, device);
      return true;
    }
    if (parts[2] === "pc" && parts[3] === "events" && method === "POST") {
      if (pcsById.get(device.id)?.userId !== device.user_id) throw new HttpError(409, "Abre primero /v1/live/pc");
      const { events } = await readJson(request);
      const list = Array.isArray(events) ? events : [];
      for (const event of list) tellPhones(device.user_id, { type: "event", pc: device.id, event });
      sendJson(response, 200, { ok: true });
      if (push && list.length) void push.handleEvents({ userId: device.user_id, pc: { id: device.id, name: device.name }, events: list, pcCount: onlinePcsOf(device.user_id).length }).catch((error) => log(`[push] ${error.message}`));
      return true;
    }
    if (parts[2] === "pc" && parts[3] === "reply" && method === "POST") {
      const { id, status, contentType, body } = await readJson(request);
      const call = pendingCalls.get(String(id ?? ""));
      if (!call || call.pcId !== device.id) throw new HttpError(404, "Esa llamada ya no espera respuesta");
      pendingCalls.delete(String(id));
      const bytes = Buffer.from(String(body ?? ""), "base64");
      if (bytes.length > MAX_REPLY_BODY_BYTES) throw new HttpError(413, "Respuesta demasiado grande");
      call.settle({ status: Number(status) || 502, contentType: String(contentType ?? ""), body: bytes });
      sendJson(response, 200, { ok: true });
      return true;
    }
    if (parts[2] === "phone" && !parts[3] && method === "GET") {
      connectPhone(request, response, device);
      return true;
    }
    if (parts[2] === "pcs" && !parts[3] && method === "GET") {
      sendJson(response, 200, { pcs: onlinePcsOf(device.user_id) });
      return true;
    }
    if (parts[2] === "pcs" && parts[3] && parts[4] === "api") {
      const apiPath = `/${parts.slice(4).join("/")}${url.search}`;
      await forwardCall(request, response, device, parts[3], apiPath);
      return true;
    }
    throw new HttpError(404, "No existe");
  };

  return { handle };
};
