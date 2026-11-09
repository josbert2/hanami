// Push notifications for the iOS app (dev.lens.workspaces) through APNs. The phone registers two kinds of tokens:
//
//   alert     its device token: "pide permiso", "Terminó", "Falló" alerts, filtered by the prefs it sends
//   activity  the push token of one Live Activity (one run on one PC): its content follows the run until it ends
//
//   POST /v1/push/register    {kind:"alert", token, environment, prefs:{finished, error, approval, sound, muted}}
//                             {kind:"activity", token, environment, pc, runId}
//   POST /v1/push/unregister  {token}
//   GET  /v1/push/status      {enabled}
//
// What to send is worked out from the live events PCs push to the relay (relay.mjs calls handleEvents). Without an
// APNs key (APNS_KEY_FILE or APNS_KEY, APNS_KEY_ID, APNS_TEAM_ID) nothing is sent, but tokens are still stored.
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { connect as connectHttp2, constants as http2Constants } from "node:http2";

export const PUSH_TOKENS_TABLE = `CREATE TABLE IF NOT EXISTS push_tokens (token VARCHAR(200) PRIMARY KEY, user_id VARCHAR(16) NOT NULL, device_id VARCHAR(16) NOT NULL, kind VARCHAR(16) NOT NULL, environment VARCHAR(16) NOT NULL, pc VARCHAR(16) NULL, run_id VARCHAR(80) NULL, prefs TEXT NULL, updated_at BIGINT NOT NULL, INDEX push_tokens_user (user_id), INDEX push_tokens_device (device_id))`;

const JWT_LIFETIME_MS = 50 * 60_000;
const APNS_TIMEOUT_MS = 15_000;
const ACTIVITY_THROTTLE_MS = 15_000;
const ACTIVITY_DISMISS_S = 15 * 60;
// A Live Activity lives 8 h at most (12 h on the lock screen): older activity tokens are leftovers of runs that never
// told us they ended (the PC went away).
const ACTIVITY_TOKEN_MAX_MS = 12 * 60 * 60_000;
const NOTIFIED_KEEP_MS = 24 * 60 * 60_000;
const BODY_MAX_CHARS = 180;
const DEFAULT_TOPIC = "dev.lens.workspaces";
const DEFAULT_PREFS = { finished: true, error: true, approval: true, sound: true, muted: [] };
const TERMINAL_STATES = new Set(["finished", "error", "stopped"]);
const DEAD_TOKEN_REASONS = new Set(["BadDeviceToken", "Unregistered", "DeviceTokenNotForTopic"]);

const normalizePrefs = (prefs) => {
  const source = prefs && typeof prefs === "object" ? prefs : {};
  return {
    finished: source.finished !== false,
    error: source.error !== false,
    approval: source.approval !== false,
    sound: source.sound !== false,
    muted: Array.isArray(source.muted) ? source.muted.map(String).slice(0, 500) : [],
  };
};
const parsePrefs = (text) => {
  try {
    return normalizePrefs(JSON.parse(text));
  } catch {
    return { ...DEFAULT_PREFS };
  }
};
const shorten = (text, max = BODY_MAX_CHARS) => {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};

// ── Storage ──────────────────────────────────────────────────────────────────────────────────────
// A token row: {token, userId, deviceId, kind, environment, pc, runId, prefs, updatedAt}.

export const createMysqlPushStore = (pool) => {
  const fromRow = (row) => ({
    token: row.token,
    userId: row.user_id,
    deviceId: row.device_id,
    kind: row.kind,
    environment: row.environment,
    pc: row.pc,
    runId: row.run_id,
    prefs: parsePrefs(row.prefs),
    updatedAt: Number(row.updated_at),
  });
  return {
    save: async (row) => {
      await pool.query(
        "INSERT INTO push_tokens (token, user_id, device_id, kind, environment, pc, run_id, prefs, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), device_id = VALUES(device_id), kind = VALUES(kind), environment = VALUES(environment), pc = VALUES(pc), run_id = VALUES(run_id), prefs = VALUES(prefs), updated_at = VALUES(updated_at)",
        [row.token, row.userId, row.deviceId, row.kind, row.environment, row.pc, row.runId, JSON.stringify(row.prefs), row.updatedAt],
      );
    },
    // Returns the user ids whose tokens went away.
    remove: async (token, userId) => {
      const [rows] = await pool.query("SELECT user_id FROM push_tokens WHERE token = ?" + (userId === undefined ? "" : " AND user_id = ?"), userId === undefined ? [token] : [token, userId]);
      if (rows.length) await pool.query("DELETE FROM push_tokens WHERE token = ?" + (userId === undefined ? "" : " AND user_id = ?"), userId === undefined ? [token] : [token, userId]);
      return rows.map((row) => row.user_id);
    },
    removeDevice: async (deviceId, userId) => {
      await pool.query("DELETE FROM push_tokens WHERE device_id = ? AND user_id = ?", [deviceId, userId]);
    },
    ofUser: async (userId) => (await pool.query("SELECT * FROM push_tokens WHERE user_id = ?", [userId]))[0].map(fromRow),
    sweepActivities: async (before) => {
      const [rows] = await pool.query("SELECT DISTINCT user_id FROM push_tokens WHERE kind = 'activity' AND updated_at < ?", [before]);
      if (rows.length) await pool.query("DELETE FROM push_tokens WHERE kind = 'activity' AND updated_at < ?", [before]);
      return rows.map((row) => row.user_id);
    },
  };
};

// The same interface in memory (tests).
export const createMemoryPushStore = () => {
  const rows = new Map();
  return {
    rows,
    save: async (row) => void rows.set(row.token, { ...row }),
    remove: async (token, userId) => {
      const row = rows.get(token);
      if (!row || (userId !== undefined && row.userId !== userId)) return [];
      rows.delete(token);
      return [row.userId];
    },
    removeDevice: async (deviceId, userId) => {
      for (const [token, row] of rows) if (row.deviceId === deviceId && row.userId === userId) rows.delete(token);
    },
    ofUser: async (userId) => [...rows.values()].filter((row) => row.userId === userId).map((row) => ({ ...row })),
    sweepActivities: async (before) => {
      const users = [];
      for (const [token, row] of rows) {
        if (row.kind !== "activity" || row.updatedAt >= before) continue;
        rows.delete(token);
        users.push(row.userId);
      }
      return users;
    },
  };
};

// ── APNs ─────────────────────────────────────────────────────────────────────────────────────────

const loadApnsConfig = (env, log) => {
  try {
    const pem = env.APNS_KEY || (env.APNS_KEY_FILE ? readFileSync(env.APNS_KEY_FILE, "utf8") : "");
    if (!pem || !env.APNS_KEY_ID || !env.APNS_TEAM_ID) return null;
    // A PEM pasted into an env var often comes with its newlines as "\n".
    return { key: createPrivateKey(pem.replace(/\\n/g, "\n")), keyId: env.APNS_KEY_ID, teamId: env.APNS_TEAM_ID };
  } catch (error) {
    log(`[push] no pude leer la llave de APNs: ${error.message}; las notificaciones quedan apagadas`);
    return null;
  }
};

// Sends one push over HTTP/2 (one connection per host, reused) and answers {status, reason}; it never throws.
export const createApnsSender = ({ key, keyId, teamId }) => {
  const sessions = new Map();
  let jwt = null;
  let jwtAt = 0;
  const providerToken = () => {
    if (jwt && Date.now() - jwtAt < JWT_LIFETIME_MS) return jwt;
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
    jwtAt = Date.now();
    const unsigned = `${encode({ alg: "ES256", kid: keyId })}.${encode({ iss: teamId, iat: Math.floor(jwtAt / 1000) })}`;
    jwt = `${unsigned}.${sign("sha256", Buffer.from(unsigned), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
    return jwt;
  };
  const sessionFor = (host) => {
    const existing = sessions.get(host);
    if (existing && !existing.closed && !existing.destroyed) return existing;
    const session = connectHttp2(`https://${host}`);
    const forget = () => sessions.get(host) === session && sessions.delete(host);
    session.on("error", forget);
    session.on("close", forget);
    session.on("goaway", forget);
    session.unref();
    sessions.set(host, session);
    return session;
  };
  return ({ token, environment, pushType, topic, priority, payload, collapseId }) =>
    new Promise((resolveSend) => {
      const host = environment === "sandbox" ? "api.sandbox.push.apple.com" : "api.push.apple.com";
      let status = 0;
      let data = "";
      try {
        const stream = sessionFor(host).request({
          ":method": "POST",
          ":path": `/3/device/${token}`,
          authorization: `bearer ${providerToken()}`,
          "apns-push-type": pushType,
          "apns-topic": topic,
          "apns-priority": String(priority),
          "content-type": "application/json",
          ...(collapseId ? { "apns-collapse-id": collapseId } : {}),
        });
        stream.setTimeout(APNS_TIMEOUT_MS, () => stream.close(http2Constants.NGHTTP2_CANCEL));
        stream.on("response", (headers) => (status = Number(headers[":status"])));
        stream.setEncoding("utf8");
        stream.on("data", (chunk) => (data += chunk));
        stream.on("end", () => {
          let reason;
          try {
            reason = JSON.parse(data).reason;
          } catch {}
          if (reason === "ExpiredProviderToken" || reason === "InvalidProviderToken") jwt = null;
          resolveSend({ status, reason });
        });
        stream.on("error", (error) => resolveSend({ status: 0, reason: error.message }));
        stream.end(JSON.stringify(payload));
      } catch (error) {
        resolveSend({ status: 0, reason: error.message });
      }
    });
};

// ── Push ─────────────────────────────────────────────────────────────────────────────────────────

export const createPush = ({ db, send, readJson, sendJson, HttpError, env = process.env, log = (line) => console.error(line) }) => {
  const sender = send ?? (() => {
    const config = loadApnsConfig(env, log);
    return config ? createApnsSender(config) : null;
  })();
  const enabled = Boolean(sender);
  const topic = env.APNS_TOPIC || DEFAULT_TOPIC;

  // Each account's tokens, kept in memory between changes (events arrive several times a second).
  const tokenCache = new Map();
  const tokensOf = (userId) => {
    if (!tokenCache.has(userId)) {
      const loading = db.ofUser(userId).catch((error) => {
        tokenCache.delete(userId);
        throw error;
      });
      tokenCache.set(userId, loading);
    }
    return tokenCache.get(userId);
  };
  const changeListeners = new Set();
  const changed = (userIds) => {
    for (const userId of new Set(userIds)) {
      tokenCache.delete(userId);
      for (const listener of changeListeners) listener(userId);
    }
  };

  // What each run looked like last ("<user>|<pc>|<runId>"), workspace names per "<pc>/<workspaceId>", what was
  // already notified, and the Live Activity throttle per run.
  const runs = new Map();
  const workspaceNames = new Map();
  const notified = new Map();
  const activities = new Map();

  const wasNotified = (key) => {
    if (notified.has(key)) return true;
    notified.set(key, Date.now());
    if (notified.size > 2000) for (const [oldKey, at] of notified) if (Date.now() - at > NOTIFIED_KEEP_MS) notified.delete(oldKey);
    return false;
  };

  const deliver = async (row, message) => {
    let result;
    try {
      result = await sender({ token: row.token, environment: row.environment, ...message });
    } catch (error) {
      result = { status: 0, reason: error.message };
    }
    if (result?.status === 410 || (result?.status === 400 && DEAD_TOKEN_REASONS.has(result.reason))) {
      changed(await db.remove(row.token).catch(() => [row.userId]));
    } else if (result && result.status !== 200) {
      log(`[push] APNs respondió ${result.status} ${result.reason ?? ""} (${message.pushType})`);
    }
    return result;
  };

  const sendAlerts = async (rows, { pc, workspaceId, wants, title, body, category, collapseId, userInfo }) => {
    const deliveries = rows
      .filter((row) => row.kind === "alert" && wants(row.prefs) && !row.prefs.muted.includes(`${pc.id}/${workspaceId}`))
      .map((row) =>
        deliver(row, {
          pushType: "alert",
          topic,
          priority: 10,
          collapseId,
          payload: {
            aps: { alert: { title, body }, category, "thread-id": `${pc.id}/${workspaceId}`, ...(row.prefs.sound ? { sound: "default" } : {}) },
            ...userInfo,
          },
        }),
      );
    await Promise.all(deliveries);
  };

  // ── Live Activities ──
  const contentState = (run) => ({
    state: String(run.state ?? "working"),
    activity: String(run.activity ?? ""),
    title: String(run.title ?? ""),
    workspaceName: String(run.workspaceName ?? ""),
    startedAt: Number(run.startedAt) || 0,
    tokens: Number(run.tokens) || 0,
    thoughtMs: Number(run.thoughtMs) || 0,
  });
  const activityRows = (rows, pcId, runId) => rows.filter((row) => row.kind === "activity" && row.pc === pcId && row.runId === runId);
  const sendActivityUpdate = async (userId, pcId, runId, priority) => {
    const key = `${userId}|${pcId}|${runId}`;
    const run = runs.get(key);
    const tracker = activities.get(key);
    if (!run || !tracker) return;
    clearTimeout(tracker.timer);
    tracker.timer = null;
    tracker.lastSentAt = Date.now();
    tracker.lastState = run.state;
    const targets = activityRows(await tokensOf(userId), pcId, runId);
    const payload = { aps: { timestamp: Math.floor(Date.now() / 1000), event: "update", "content-state": contentState(run) } };
    await Promise.all(targets.map((row) => deliver(row, { pushType: "liveactivity", topic: `${topic}.push-type.liveactivity`, priority, payload })));
  };
  // A new state goes out at once; activity and progress at most once every 15 s, the latest one at the end of the window.
  const scheduleActivity = async (userId, pcId, runId, rows) => {
    if (!activityRows(rows, pcId, runId).length) return;
    const key = `${userId}|${pcId}|${runId}`;
    const run = runs.get(key);
    const tracker = activities.get(key) ?? { lastSentAt: 0, lastState: null, timer: null };
    activities.set(key, tracker);
    if (run.state !== tracker.lastState) return sendActivityUpdate(userId, pcId, runId, 10);
    const wait = tracker.lastSentAt + ACTIVITY_THROTTLE_MS - Date.now();
    if (wait <= 0) return sendActivityUpdate(userId, pcId, runId, 5);
    if (!tracker.timer) {
      tracker.timer = setTimeout(() => void sendActivityUpdate(userId, pcId, runId, 5).catch((error) => log(`[push] ${error.message}`)), wait);
      tracker.timer.unref?.();
    }
  };
  const endActivity = async (userId, pcId, runId, rows) => {
    const key = `${userId}|${pcId}|${runId}`;
    clearTimeout(activities.get(key)?.timer);
    activities.delete(key);
    const run = runs.get(key);
    const targets = activityRows(rows, pcId, runId);
    if (!targets.length) return;
    const now = Math.floor(Date.now() / 1000);
    const payload = { aps: { timestamp: now, event: "end", "content-state": contentState(run), "dismissal-date": now + ACTIVITY_DISMISS_S } };
    await Promise.all(targets.map((row) => deliver(row, { pushType: "liveactivity", topic: `${topic}.push-type.liveactivity`, priority: 10, payload })));
    for (const row of targets) await db.remove(row.token).catch(() => {});
    changed([userId]);
  };

  // ── Events from a PC ──
  const RELEVANT = new Set(["run", "progress", "permission"]);
  const nameOf = (pc, workspaceId, given) => {
    if (given) workspaceNames.set(`${pc.id}/${workspaceId}`, String(given));
    return workspaceNames.get(`${pc.id}/${workspaceId}`) ?? "Workspaces";
  };

  const processEvents = async ({ userId, pc, events, pcCount = 1 }) => {
    if (!enabled || !events.some((event) => RELEVANT.has(event?.type))) return;
    const rows = await tokensOf(userId);
    if (!rows.length) return;
    const withPc = (body) => (pcCount > 1 && pc.name ? `${pc.name} · ${body}` : body);

    for (const event of events) {
      if (event?.type === "run" && event.run?.runId) {
        const key = `${userId}|${pc.id}|${event.run.runId}`;
        const run = { ...runs.get(key), ...event.run };
        run.workspaceName = nameOf(pc, run.workspaceId, event.run.workspaceName);
        runs.set(key, run);

        if ((run.state === "finished" || run.state === "error") && !wasNotified(`run|${key}`)) {
          const isFinished = run.state === "finished";
          await sendAlerts(rows, {
            pc,
            workspaceId: run.workspaceId,
            wants: (prefs) => (isFinished ? prefs.finished : prefs.error),
            title: `${isFinished ? "Terminó" : "Falló"} · ${run.workspaceName}`,
            body: withPc(shorten(run.title || (isFinished ? "La corrida terminó" : "La corrida falló"))),
            category: "CORRIDA",
            collapseId: `run-${run.runId}`.slice(0, 64),
            userInfo: { kind: "run", pc: pc.id, pcName: pc.name, runId: run.runId, workspaceId: run.workspaceId, sessionId: run.sessionId ?? null, state: run.state },
          });
        }
        if (TERMINAL_STATES.has(run.state)) {
          await endActivity(userId, pc.id, run.runId, rows);
          runs.delete(key);
        } else {
          await scheduleActivity(userId, pc.id, run.runId, rows);
        }
      } else if (event?.type === "progress" && event.runId) {
        const key = `${userId}|${pc.id}|${event.runId}`;
        const run = runs.get(key);
        if (!run) continue;
        runs.set(key, { ...run, tokens: event.tokens ?? run.tokens, thoughtMs: event.thoughtMs ?? run.thoughtMs });
        await scheduleActivity(userId, pc.id, event.runId, rows);
      } else if (event?.type === "permission" && event.permission?.id) {
        const permission = event.permission;
        if (wasNotified(`permission|${userId}|${pc.id}|${permission.id}`)) continue;
        const workspaceName = nameOf(pc, permission.workspaceId, permission.workspaceName);
        const questions = Array.isArray(permission.input?.questions) ? permission.input.questions : [];
        const isQuestion = permission.toolName === "AskUserQuestion" && questions.length > 0;
        const detail = isQuestion ? questions[0]?.question : permission.summary ? `${permission.toolName}: ${permission.summary}` : permission.toolName;
        await sendAlerts(rows, {
          pc,
          workspaceId: permission.workspaceId,
          wants: (prefs) => prefs.approval,
          title: isQuestion ? `${workspaceName} te hace una pregunta` : `${workspaceName} pide permiso`,
          body: withPc(shorten(detail || "Necesita tu permiso para seguir")),
          category: isQuestion ? "PREGUNTA" : "PERMISO",
          collapseId: permission.id.slice(0, 64),
          userInfo: { kind: "permission", pc: pc.id, pcName: pc.name, permissionId: permission.id, runId: permission.runId, workspaceId: permission.workspaceId, sessionId: permission.sessionId ?? null },
        });
      }
    }
  };

  // One batch at a time per account, so a run's events are handled in the order the PC sent them.
  const queues = new Map();
  const handleEvents = (batch) => {
    const next = (queues.get(batch.userId) ?? Promise.resolve())
      .then(() => processEvents(batch))
      .catch((error) => log(`[push] ${error.message}`));
    queues.set(batch.userId, next);
    void next.then(() => queues.get(batch.userId) === next && queues.delete(batch.userId));
    return next;
  };

  // ── Routes (/v1/push/…) ──
  const TOKEN = /^[0-9A-Za-z_-]{16,200}$/;
  const handle = async (request, response, parts, device) => {
    if (parts[1] !== "push" || !["register", "unregister", "status"].includes(parts[2])) return false;
    const method = request.method ?? "GET";
    if (parts[2] === "status" && method === "GET") {
      sendJson(response, 200, { enabled });
      return true;
    }
    if (parts[2] === "register" && method === "POST") {
      const body = await readJson(request);
      const token = String(body.token ?? "");
      if (!TOKEN.test(token)) throw new HttpError(400, "Token de notificaciones inválido");
      if (!["sandbox", "production"].includes(body.environment)) throw new HttpError(400, "environment tiene que ser sandbox o production");
      let row;
      if (body.kind === "alert") {
        row = { token, userId: device.user_id, deviceId: device.id, kind: "alert", environment: body.environment, pc: null, runId: null, prefs: normalizePrefs(body.prefs), updatedAt: Date.now() };
      } else if (body.kind === "activity") {
        if (!body.pc || !body.runId) throw new HttpError(400, "Falta pc o runId");
        row = { token, userId: device.user_id, deviceId: device.id, kind: "activity", environment: body.environment, pc: String(body.pc).slice(0, 16), runId: String(body.runId).slice(0, 80), prefs: { ...DEFAULT_PREFS }, updatedAt: Date.now() };
      } else {
        throw new HttpError(400, "kind tiene que ser alert o activity");
      }
      const swept = await db.sweepActivities(Date.now() - ACTIVITY_TOKEN_MAX_MS);
      await db.save(row);
      changed([...swept, device.user_id]);
      sendJson(response, 200, { ok: true, enabled });
      // A run already under way gets its Live Activity up to date right away.
      if (row.kind === "activity" && runs.has(`${device.user_id}|${row.pc}|${row.runId}`)) {
        activities.delete(`${device.user_id}|${row.pc}|${row.runId}`);
        void tokensOf(device.user_id)
          .then((rows) => scheduleActivity(device.user_id, row.pc, row.runId, rows))
          .catch((error) => log(`[push] ${error.message}`));
      }
      return true;
    }
    if (parts[2] === "unregister" && method === "POST") {
      const { token } = await readJson(request);
      changed(await db.remove(String(token ?? ""), device.user_id));
      sendJson(response, 200, { ok: true });
      return true;
    }
    throw new HttpError(404, "No existe");
  };

  // Whether this account wants the PCs' events even with no phone listening.
  const wanted = async (userId) => enabled && (await tokensOf(userId)).length > 0;
  const forgetDevice = async (deviceId, userId) => {
    await db.removeDevice(deviceId, userId);
    changed([userId]);
  };

  return { enabled, handle, handleEvents, wanted, forgetDevice, onChange: (listener) => changeListeners.add(listener) };
};
