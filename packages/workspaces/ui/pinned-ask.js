// Mensaje fijado (variante 3, isla con anillo): once your last message scrolls out of view, a pill floats under the
// header with what you asked in a few words and how far Claude got through its task list. A click takes you back to
// the message; when it is on screen again the pill goes away. Ajustes → Apariencia → «Mensaje fijado».
const RING = 2 * Math.PI * 13;
const FILLERS = /^(?:hola|holi|oye|amigo|amiga|bueno|ok|okay|dale|porfa(?:vor)?|por favor|pls|plis|che|mira|ya|y|entonces|ahora)\b[\s,.!:]*/i;

// Your message in a few words: the pedidos Claude wrote down for it when there are, otherwise its first sentence.
const shortAsk = (text) => {
  let line = String(text ?? "").split(/\n\s*Agentes para este pedido:/)[0].replace(/\s+/g, " ").trim();
  for (let guard = 0; guard < 6 && FILLERS.test(line); guard += 1) line = line.replace(FILLERS, "");
  line = line.replace(/\b(?:porfa(?:vor)?|por favor|pls|plis|amigo)\b[\s,.!]*/gi, " ").replace(/\s+/g, " ").trim();
  const sentence = line.split(/(?<=[.?!])\s|\?|\n/)[0].replace(/[\s,.:;!?]+$/, "");
  const clipped = sentence.length > 64 ? `${sentence.slice(0, 63).replace(/\s+\S*$/, "")}…` : sentence;
  return clipped ? clipped[0].toUpperCase() + clipped.slice(1) : "Tu último mensaje";
};
const elapsed = (ms) => {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.round((ms % 60000) / 1000);
  return minutes ? `${minutes} min${seconds ? ` ${seconds} s` : ""}` : `${seconds} s`;
};

export const initPinnedAsk = ({ state, byId, buildTaskList, parseUserMessage, runForView, mode, escapeHtml }) => {
  const thread = byId("thread");
  const container = byId("messages");
  if (!thread || !container) return { update: () => {} };
  const wrap = document.createElement("div");
  wrap.className = "pinned-ask-wrap";
  wrap.hidden = true;
  thread.append(wrap);
  let targetId = null;

  const hide = () => {
    wrap.hidden = true;
    targetId = null;
  };
  const update = () => {
    const setting = mode();
    if (setting === "off" || thread.hidden || thread.classList.contains("is-empty")) return hide();
    const items = state.itemsByKey.get(state.viewKey) ?? [];
    const index = items.map((item) => item.kind === "text" && item.role === "user").lastIndexOf(true);
    if (index < 0) return hide();
    const ask = items[index];
    const message = container.querySelector(`[data-user-id="${CSS.escape(ask.id)}"]`);
    if (!message) return hide();
    // Only once the message is above the view: below it (scrolled up past it) the pill would point the wrong way.
    if (message.getBoundingClientRect().bottom > container.getBoundingClientRect().top + 8) return hide();

    // The tasks of this ask: new since the message, or still open from before.
    const before = buildTaskList(items.slice(0, index));
    const tasks = buildTaskList(items).filter((task) => {
      const earlier = before.find((candidate) => candidate.id === task.id && candidate.subject === task.subject);
      return !earlier || earlier.status !== "completed";
    });
    if (setting === "tasks" && !tasks.length) return hide();
    const run = runForView();
    const isWaiting = Boolean(run) && [...state.permissions.values()].some((permission) => permission.runId === run.runId);
    const done = tasks.filter((task) => task.status === "completed").length;
    const current = tasks.find((task) => task.status === "in_progress") ?? tasks.find((task) => task.status !== "completed");
    const pedidos = items
      .slice(index + 1)
      .filter((item) => item.kind === "tool" && /anotar_pedido$/.test(item.name ?? "") && item.input?.title)
      .map((item) => item.input.title);
    const summary = pedidos.length ? `${pedidos[0]}${pedidos.length > 1 ? ` y ${pedidos.length - 1} más` : ""}` : shortAsk(parseUserMessage(ask.text).text);
    const isFinished = !run && (!tasks.length || done === tasks.length);
    const lastAt = items.slice(index + 1).map((item) => item.at).filter(Boolean).at(-1);
    const took = ask.at && lastAt && lastAt > ask.at ? ` en ${elapsed(lastAt - ask.at)}` : "";

    let now;
    if (isWaiting) now = `<b>Esperando tu permiso</b>${tasks.length ? `<span> · ${done} de ${tasks.length}</span>` : ""}`;
    else if (run) now = tasks.length ? `<b>${escapeHtml(current?.activeForm || current?.subject || "Trabajando")}</b><span> · ${Math.min(done + 1, tasks.length)} de ${tasks.length}</span>` : "<b>Claude está trabajando…</b>";
    else if (isFinished) now = tasks.length ? `${tasks.length === 1 ? "1 tarea lista" : `${tasks.length} tareas listas`}${took}` : `Claude respondió${took}`;
    else now = `Claude paró<span> · ${done} de ${tasks.length}</span>`;

    const share = tasks.length ? done / tasks.length : isFinished ? 1 : 0;
    const mid = isFinished
      ? '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" class="pinned-ask-check"><path d="m6 12.5 4 4 8-9"></path></svg>'
      : tasks.length
        ? `<span>${done}</span>`
        : "";
    const status = isWaiting ? "waiting" : run ? "working" : isFinished ? "done" : "stopped";
    const html = `<button type="button" class="pinned-ask" data-status="${status}" aria-label="Ir a tu mensaje: ${escapeHtml(summary)}">
      <span class="pinned-ask-ring${run && !tasks.length ? " is-spinning" : ""}"><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="13" class="pinned-ask-track"></circle><circle cx="17" cy="17" r="13" class="pinned-ask-fill" stroke-dasharray="${(run && !tasks.length ? 0.25 : share) * RING} ${RING}"></circle></svg><span class="pinned-ask-mid">${mid}</span></span>
      <span class="pinned-ask-line"><span class="pinned-ask-sum">${escapeHtml(summary)}</span><span class="pinned-ask-now">${now}</span></span>
      <span class="pinned-ask-go">Ver mensaje<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"></path></svg></span>
    </button>`;
    if (wrap.innerHTML !== html) wrap.innerHTML = html;
    wrap.style.top = `${(byId("thread")?.querySelector(".thread-header")?.offsetHeight ?? 52) + 10}px`;
    targetId = ask.id;
    wrap.hidden = false;
  };

  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  };
  container.addEventListener("scroll", schedule, { passive: true });
  new MutationObserver(schedule).observe(container, { childList: true, subtree: true, characterData: true });
  window.addEventListener("resize", schedule);
  wrap.addEventListener("click", () => {
    const message = targetId && container.querySelector(`[data-user-id="${CSS.escape(targetId)}"]`);
    message?.scrollIntoView({ block: "start", behavior: "smooth" });
  });
  return { update: schedule };
};
