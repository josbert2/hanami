// Takes the cropped screenshots for the feature log (ui/features/index.html) from a running Workspaces (:4360).
// Live states (an answer streaming, a plan waiting) are simulated with a fake event stream, so nothing is sent to
// Claude. Images land in ui/features/img/ (kept out of git: some show Mochi). Run: node scripts/capture-features.mjs
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "..", "ui", "features", "img");
const BASE = process.env.WORKSPACES_URL ?? "http://localhost:4360";
const PLAYWRIGHT = process.env.PLAYWRIGHT_CORE ?? join(HERE, "..", "..", "mobile-lab", "node_modules", "playwright-core", "index.mjs");
const BROWSER = process.env.CHROME_PATH ?? `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-linux64/chrome-headless-shell`;
mkdirSync(OUT, { recursive: true });

const { chromium } = await import(PLAYWRIGHT);
const browser = await chromium.launch({ executablePath: BROWSER });
const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 });
await page.addInitScript(() => {
  class FakeEventSource {
    constructor() {
      window.__fakeSource = this;
      setTimeout(() => this.emit({ type: "hello", runs: [] }), 50);
    }
    emit(data) {
      this.onmessage?.({ data: JSON.stringify(data) });
    }
    close() {}
    addEventListener() {}
  }
  window.EventSource = FakeEventSource;
});
// Nothing leaves the browser: sends and uploads are answered locally.
await page.route(/\/api\/workspaces\/[^/]+\/messages$/, (route) => route.fulfill({ json: { runId: "demo-run", state: "working", startedAt: Date.now(), activity: "Leyendo tu pedido" } }));
await page.route(/\/api\/uploads/, (route) => route.fulfill({ json: { path: "/tmp/demo.jpg" } }));

const done = [];
const shot = async (name, run) => {
  try {
    const locator = await run();
    await locator.screenshot({ path: join(OUT, `${name}.jpg`), type: "jpeg", quality: 82 });
    done.push(name);
    console.log("✓", name);
  } catch (error) {
    console.log("✗", name, error.message.split("\n")[0]);
  }
};
const wait = (milliseconds) => page.waitForTimeout(milliseconds);
const emit = (event) => page.evaluate((data) => window.__fakeSource.emit(data), event);

await page.goto(BASE, { waitUntil: "load" });
await wait(1500);
const workspaces = await page.evaluate(async () => (await (await fetch("/api/workspaces")).json()).map((workspace) => ({ id: workspace.id, name: workspace.name })));
const main = workspaces.find((workspace) => workspace.name === "ERP") ?? workspaces[0];
const test = workspaces.find((workspace) => workspace.name === "Prueba") ?? workspaces[0];

// Sidebar: groups, pinned, categories at the end.
await shot("barra-lateral", async () => page.locator(".sidebar, aside").first());

// A long real session: folded turns, changed files, minimap, sources.
await page.click(`.workspace-row[data-workspace="${main.id}"]`);
await wait(900);
await page.click("[data-sessions-more]").catch(() => {});
await wait(300);
const busySession = await page.evaluate(async (workspaceId) => {
  const sessions = await (await fetch(`/api/workspaces/${workspaceId}/sessions`)).json();
  for (const session of sessions.slice(0, 15)) {
    const items = await (await fetch(`/api/workspaces/${workspaceId}/sessions/${session.sessionId}`)).json();
    if (items.filter((item) => item.kind === "tool").length > 20) return session.sessionId;
  }
  return sessions[0]?.sessionId;
}, main.id);
await page.evaluate((sessionId) => document.querySelector(`[data-session="${sessionId}"]`)?.click(), busySession);
await wait(1800);
await shot("turno-plegado", async () => {
  const fold = page.locator(".turn-fold").last();
  await fold.scrollIntoViewIfNeeded();
  await wait(300);
  const box = await fold.boundingBox();
  const thread = await page.locator("#messages").boundingBox();
  return { screenshot: (options) => page.screenshot({ ...options, clip: { x: thread.x, y: Math.max(thread.y, box.y - 120), width: thread.width, height: Math.min(380, thread.y + thread.height - Math.max(thread.y, box.y - 120)) } }) };
});
await shot("minimapa", async () => {
  const thread = await page.locator("#messages").boundingBox();
  return { screenshot: (options) => page.screenshot({ ...options, clip: { x: thread.x + thread.width - 240, y: thread.y, width: 240, height: Math.min(520, thread.height) } }) };
});
// A session picked up after a pause: the divider.
const pausedSession = await page.evaluate(async (workspaceId) => {
  const sessions = await (await fetch(`/api/workspaces/${workspaceId}/sessions`)).json();
  for (const session of sessions.slice(0, 15)) {
    const items = (await (await fetch(`/api/workspaces/${workspaceId}/sessions/${session.sessionId}`)).json()).filter((item) => item.at);
    if (items.some((item, index) => index && item.at - items[index - 1].at > 45 * 60000)) return session.sessionId;
  }
  return null;
}, main.id);
if (pausedSession) {
  await page.evaluate((id) => document.querySelector(`[data-session="${id}"]`)?.click(), pausedSession);
  await wait(1500);
  await shot("separador-retomar", async () => {
    const divider = page.locator(".resume-divider").first();
    await divider.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await wait(300);
    const box = await divider.boundingBox();
    const thread = await page.locator("#messages").boundingBox();
    return { screenshot: (options) => page.screenshot({ ...options, clip: { x: thread.x, y: box.y - 90, width: thread.width - 30, height: 200 } }) };
  });
}

// The test workspace: simulated answer with sources, quotes, streaming.
await page.click(`.workspace-row[data-workspace="${test.id}"]`);
await wait(900);
await page.locator("[data-session]").first().click();
await wait(1200);
const sessionId = await page.evaluate(() => document.querySelector("[data-session]")?.dataset.session);
await emit({ type: "items", runId: "demo", sessionId, items: [
  { kind: "text", role: "user", id: "demo-user", text: "¿De dónde sale el comando sl?", at: Date.now() - 4000 },
  { kind: "text", role: "assistant", id: "demo-answer", text: "El comando **sl** dibuja un tren en la terminal cuando escribes mal `ls` https://github.com/mtoyoda/sl https://packages.debian.org/sl\n\nLo explica la [página del manual](https://linux.die.net/man/6/sl).", at: Date.now() },
] });
await wait(500);
await shot("fuentes-como-chips", async () => {
  await page.locator('[data-text-id="demo-answer"] [data-source-chip]').first().click();
  await wait(250);
  const answer = page.locator('[data-text-id="demo-answer"]');
  const box = await answer.boundingBox();
  return { screenshot: (options) => page.screenshot({ ...options, clip: { x: box.x - 8, y: box.y - 8, width: Math.min(720, box.width + 16), height: box.height + 120 } }) };
});
await page.mouse.click(5, 5);
await shot("hora-y-copiar", async () => {
  const answer = page.locator('[data-text-id="demo-answer"]');
  await answer.hover();
  await wait(250);
  return answer;
});
await shot("citar", async () => {
  await page.evaluate(() => {
    const paragraph = document.querySelector('[data-text-id="demo-answer"] p');
    const range = document.createRange();
    range.selectNodeContents(paragraph);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  });
  await wait(300);
  const answer = await page.locator('[data-text-id="demo-answer"]').boundingBox();
  return { screenshot: (options) => page.screenshot({ ...options, clip: { x: answer.x - 8, y: answer.y - 48, width: Math.min(720, answer.width + 16), height: answer.height + 56 } }) };
});
await page.click(".cite-button").catch(() => {});
await page.evaluate(() => getSelection().removeAllRanges());
await page.fill("#prompt", "Muy largo para pegar…");
await page.evaluate(() => {
  const prompt = document.getElementById("prompt");
  prompt.value = "";
  const transfer = new DataTransfer();
  transfer.setData("text/plain", Array.from({ length: 24 }, (_, index) => `[${index}] GET /api/leads 200 34ms`).join("\n"));
  prompt.dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true }));
});
await wait(300);
await shot("adjuntos-cita-y-pegado", async () => page.locator(".composer-box").last());
await page.evaluate(() => document.querySelectorAll("[data-remove-attachment]").forEach((button) => button.click()));

// Streaming answer: shimmer tail and the status line.
await emit({ type: "run", run: { runId: "demo-run", workspaceId: test.id, sessionId, state: "working", title: "demo", startedAt: Date.now() - 6000, activity: "Escribiendo la respuesta" } });
await page.evaluate(async (sid) => {
  const words = "Revisé los últimos commits de main: el boot del lens ya vive en el plugin de Vite, los mockups se agrupan por workspace y las reglas llegan a cada sesión. Nada de esto toca producción y se prueba con el servidor de desarrollo levantado.".split(/(?<= )/);
  for (let index = 0; index < words.length; index += 3) {
    window.__fakeSource.emit({ type: "delta", runId: "demo-run", sessionId: sid, text: words.slice(index, index + 3).join("") });
    await new Promise((resolve) => setTimeout(resolve, 70));
  }
}, sessionId);
await wait(250);
await shot("texto-en-vivo", async () => {
  const live = await page.locator(".message-assistant.is-live").boundingBox();
  const status = await page.locator("#thinking").boundingBox().catch(() => null);
  const bottom = status ? status.y + status.height : live.y + live.height;
  return { screenshot: (options) => page.screenshot({ ...options, clip: { x: live.x - 8, y: live.y - 8, width: Math.min(760, live.width + 16), height: bottom - live.y + 16 } }) };
});
await emit({ type: "items", runId: "demo-run", sessionId, items: [{ kind: "text", role: "assistant", id: "demo-final", text: "Listo.", at: Date.now() }] });
await emit({ type: "run", run: { runId: "demo-run", workspaceId: test.id, sessionId, state: "finished", title: "demo", startedAt: Date.now(), endedAt: Date.now() } });
await wait(300);
// Plan mode card.
await emit({ type: "run", run: { runId: "demo-plan", workspaceId: test.id, sessionId, state: "approval", title: "plan", startedAt: Date.now(), activity: "Esperando" } });
await emit({ type: "permission", permission: { id: "demo-perm", runId: "demo-plan", workspaceId: test.id, sessionId, toolName: "ExitPlanMode", input: { plan: "## Plan\n\n1. Agregar **validación** al formulario de leads\n2. Probarlo con Playwright en local\n3. Subir el cambio a master" } } });
await wait(500);
await shot("modo-plan", async () => page.locator(".plan-card"));
await emit({ type: "permission-resolved", permissionId: "demo-perm" });
await emit({ type: "run", run: { runId: "demo-plan", workspaceId: test.id, sessionId, state: "finished", title: "plan", startedAt: Date.now(), endedAt: Date.now() } });
await emit({ type: "run", run: { runId: "demo-run", workspaceId: test.id, sessionId, state: "finished", title: "demo", startedAt: Date.now(), endedAt: Date.now() } });
await wait(300);

// Command palette with a search inside conversations.
await page.keyboard.press("Control+k");
await wait(600);
await page.keyboard.type("cajón");
await wait(1500);
await shot("paleta", async () => page.locator(".palette"));
await page.keyboard.press("Escape");

// Drafts (stash) and snooze menu.
await page.fill("#prompt", "Revisar el empty state de facturas mañana");
await page.focus("#prompt");
await page.keyboard.press("Control+s");
await wait(300);
await page.click(".stash-badge");
await wait(200);
await shot("borradores", async () => {
  // The menu opens above the composer, so the crop spans both.
  const menu = await page.locator(".stash-menu").boundingBox();
  const box = await page.locator(".composer-box").last().boundingBox();
  const top = Math.min(menu?.y ?? box.y, box.y) - 8;
  return { screenshot: (options) => page.screenshot({ ...options, clip: { x: box.x - 8, y: top, width: box.width + 16, height: box.y + box.height - top + 8 } }) };
});
await page.mouse.click(5, 5);
await page.evaluate(() => document.querySelector("[data-snooze-session]")?.click());
await wait(250);
await shot("posponer", async () => page.locator(".snooze-menu"));
await page.mouse.click(5, 5);
await page.evaluate(() => {
  try {
    localStorage.removeItem("lens-ws-stash");
  } catch {}
});

// Side surfaces: references and mockups.
await page.click("#toggle-dev").catch(() => {});
await wait(300);
if (await page.isVisible("#surface-back")) await page.click("#surface-back");
await page.click('[data-surface-open="references"]');
await page.fill("[data-reference-query]", "checkout");
await page.click("[data-reference-search] button");
await page.waitForSelector(".reference-card:not(.is-ghost)", { timeout: 15000 }).catch(() => {});
await wait(1500);
await shot("referencias", async () => page.locator("#dev-pane"));
await page.click("#surface-back");
await page.click('[data-surface-open="mockups"]');
await wait(500);
await page.click('[data-mockup-scope="all"]').catch(() => {});
await wait(2500);
await shot("mockups-por-workspace", async () => page.locator("#dev-pane"));
await page.click("#toggle-dev").catch(() => {});

// Workspace rules (settings dialog).
await page.evaluate((workspaceId) => document.querySelector(`[data-workspace-settings="${workspaceId}"]`)?.click(), test.id);
await wait(600);
await shot("reglas", async () => page.locator(".settings-group, .wss-section").filter({ has: page.locator("#wss-rules") }).first());
await page.keyboard.press("Escape");
await page.click("#wss-close").catch(() => {});

// Settings: live text, usage, notifications.
await page.click('.rail-item[data-view="settings"]');
await page.click('[data-settings-nav="appearance"]');
await wait(400);
await shot("ajustes-texto-en-vivo", async () => {
  const group = page.locator(".settings-group:has(#stream-preview)");
  await group.scrollIntoViewIfNeeded();
  await page.click("#stream-replay");
  await wait(900);
  return group;
});
await page.click('[data-settings-nav="usage"]');
await page.waitForSelector(".usage-tile", { timeout: 20000 }).catch(() => {});
await shot("uso", async () => page.locator(".settings-group:has(#settings-usage)"));
await page.click('[data-settings-nav="notifications"]');
await wait(300);
await shot("sonidos", async () => page.locator(".settings-row:has(#pref-sounds)"));
await page.click('.rail-item[data-view="board"]').catch(() => {});
await wait(1500);
await shot("tablero", async () => page.locator("#board"));

await browser.close();
console.log(`\n${done.length} capturas en ${OUT}`);
