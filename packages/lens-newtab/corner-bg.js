// Mochi asomado del borde (docs/mockups manual-20261008-mochi-esquina, variante 3), en segundo plano: el content
// script corner.js corre en cada web y no puede leer localhost:4360 (CORS), así que le pregunta aquí. Una lectura
// sirve 3 s a todas las pestañas. Lo carga background.js con importScripts.
"use strict";

const CORNER_TTL_MS = 3000;
let cornerCache = { at: 0, value: null, pending: null };

const readCorner = async () => {
  if (cornerCache.value && Date.now() - cornerCache.at < CORNER_TTL_MS) return cornerCache.value;
  if (cornerCache.pending) return cornerCache.pending;
  cornerCache.pending = (async () => {
    try {
      const [runs, workspaces, waiting] = await Promise.all([getJson("/runs"), getJson("/workspaces"), getJson("/permissions").catch(() => ({ permissions: [] }))]);
      const list = Array.isArray(workspaces) ? workspaces : workspaces?.workspaces ?? [];
      const nameOf = (id) => list.find((ws) => ws.id === id)?.name ?? "Workspaces";
      const colorOf = (id) => list.find((ws) => ws.id === id)?.mochiColor ?? null;
      const pathOf = (id) => list.find((ws) => ws.id === id)?.path ?? "";
      const value = {
        ok: true,
        live: (runs.live ?? []).map((run) => ({ runId: run.runId, workspaceId: run.workspaceId, sessionId: run.sessionId, name: nameOf(run.workspaceId), color: colorOf(run.workspaceId), state: run.state, activity: run.activity ?? "", title: run.title ?? "", link: wsUrl(run.workspaceId, run.sessionId) })),
        finished: (runs.recent ?? []).filter((run) => run.state === "finished" && run.endedAt).slice(0, 5).map((run) => ({ runId: run.runId, name: nameOf(run.workspaceId), title: run.title ?? "", summary: run.summary ?? "", changed: run.changed ?? [], files: run.files ?? 0, add: run.add ?? 0, del: run.del ?? 0, startedAt: run.startedAt ?? 0, endedAt: run.endedAt, link: wsUrl(run.workspaceId, run.sessionId) })),
        permissions: (waiting.permissions ?? []).map((permission) => ({ id: permission.id, runId: permission.runId, name: nameOf(permission.workspaceId), toolName: permission.toolName, canAlwaysAllow: permission.canAlwaysAllow === true, alwaysLabel: permission.alwaysLabel ?? "", command: permission.toolName === "Bash" ? String(permission.input?.command ?? "") : "", description: String(permission.input?.description ?? ""), cwd: pathOf(permission.workspaceId), detail: permission.toolName === "AskUserQuestion" ? permission.input?.questions?.[0]?.question ?? "" : permissionDetail(permission), link: wsUrl(permission.workspaceId, permission.sessionId) })),
      };
      cornerCache = { at: Date.now(), value, pending: null };
      return value;
    } catch {
      cornerCache = { at: Date.now(), value: { ok: false, live: [], finished: [], permissions: [] }, pending: null };
      return cornerCache.value;
    }
  })();
  return cornerCache.pending;
};

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message?.type === "corner-state") {
    readCorner().then(reply);
    return true;
  }
  if (message?.type === "corner-answer" && message.id) {
    fetch(`${API}/permissions/${encodeURIComponent(message.id)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ choice: ["allow", "always"].includes(message.choice) ? message.choice : "deny" }) })
      .then((res) => {
        cornerCache.at = 0;
        reply({ ok: res.ok, status: res.status });
      })
      .catch(() => reply({ ok: false }));
    return true;
  }
  if (message?.type === "corner-open" && message.url) {
    chrome.tabs.create({ url: message.url });
  }
});
