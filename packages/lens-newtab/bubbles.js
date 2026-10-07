// Mochis que hablan: el globito de cómic de la app (hero-bubble) sobre cada Mochi, con frases al azar según su
// estado. Sale al pasar el mouse, cuando un workspace termina y, de vez en cuando, solo. Va en el body para
// sobrevivir a los repintados. Se apaga en ajustes («Mochis que hablan»).
const MOCHI_LINES = {
  working: ["Dame un segundo…", "Estoy en eso.", "Leyendo {ws}…", "Esto va bien.", "Casi, casi.", "No me distraigas, que me pierdo.", "Tecleando a mil.", "Ya casi tengo algo."],
  approval: ["¿Me dejas seguir?", "Necesito tu permiso.", "¿Le doy?", "Te estoy esperando.", "Un clic y sigo."],
  finished: ["¡Listo!", "¡Terminé!", "Quedó bonito, mira.", "Misión cumplida.", "¿Qué más hacemos?", "¡Hecho en {ws}!", "Eso salió solo."],
  dirty: ["Hay cambios sin commit…", "¿Commiteamos?", "No te olvides de subir esto.", "{ws} tiene cosas pendientes."],
  idle: ["¿Le metemos a algo?", "Estoy listo cuando tú digas.", "¿Arreglamos algo hoy?", "¿Qué hay de nuevo en {ws}?", "{ws} y yo nos llevamos bien."],
  sleeping: ["Zzz…", "Cinco minutitos más…", "Soñaba con tests verdes.", "Despiértame si me necesitas."],
  hover: ["¡Hola!", "¡Ey! ¿Qué tal?", "Aquí estoy.", "¿Me necesitas?", "¡Cosquillas no!"],
};
const lineFor = (kind, ws) => {
  const lines = MOCHI_LINES[kind] ?? MOCHI_LINES.idle;
  return lines[Math.floor(Math.random() * lines.length)].replace("{ws}", ws?.name ?? "este proyecto");
};
const bubbles = new Map(); // workspaceId -> { el, timer, typer }
const canvasOf = (ws) => [...document.querySelectorAll(`a[href*="${ws.id}"] canvas.mochi`)].find((c) => c.getBoundingClientRect().width > 40);
const mochiSayAt = (ws, text, duration = 2600) => {
  if (!state.settings.talk || document.hidden) return;
  const canvas = canvasOf(ws);
  if (!canvas) return;
  const box = canvas.getBoundingClientRect();
  const previous = bubbles.get(ws.id);
  if (previous) { clearTimeout(previous.timer); clearInterval(previous.typer); previous.el.remove(); }
  const el = document.createElement("div");
  el.className = "mochi-bubble";
  el.setAttribute("role", "status");
  el.style.left = `${box.left + box.width / 2}px`;
  el.style.top = `${box.top + box.height * 0.18}px`;
  document.body.append(el);
  const entry = { el, timer: 0, typer: 0 };
  bubbles.set(ws.id, entry);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let index = 0;
  if (reduced) el.textContent = text;
  else entry.typer = setInterval(() => { el.textContent = text.slice(0, ++index); if (index >= text.length) clearInterval(entry.typer); }, 24);
  entry.timer = setTimeout(() => {
    el.classList.add("is-leaving");
    entry.timer = setTimeout(() => { el.remove(); if (bubbles.get(ws.id) === entry) bubbles.delete(ws.id); }, 220);
  }, duration + text.length * 24);
};
const kindOf = (ws) => {
  const st = wsStatus(ws);
  if (st.mochi === "finished") return "finished";
  if (st.key === "approval") return "approval";
  if (st.key === "working") return "working";
  if (st.mochi === "sleeping") return "sleeping";
  return st.key === "dirty" ? "dirty" : "idle";
};
// Al terminar: «¡Listo!» un instante después del brillo.
hooks.afterRefresh.push((event) => { if (event.type === "finished") setTimeout(() => mochiSayAt(event.ws, lineFor("finished", event.ws)), 450); });
// Al pasar el mouse: un saludo (o lo que está haciendo), como mucho cada 6 s por Mochi.
const greetedAt = new Map();
document.addEventListener("mouseover", (event) => {
  const canvas = event.target.closest?.("a canvas.mochi");
  if (!canvas) return;
  const ws = state.workspaces.find((candidate) => canvas.closest("a").href.includes(candidate.id));
  if (!ws || Date.now() - (greetedAt.get(ws.id) ?? 0) < 6000) return;
  greetedAt.set(ws.id, Date.now());
  const kind = kindOf(ws);
  mochiSayAt(ws, lineFor(Math.random() < 0.5 && kind !== "sleeping" ? "hover" : kind, ws));
});
// Solo, de vez en cuando: primero quien pide permiso, después quien trabaja; si no, cualquiera.
const chatter = () => {
  if (state.status === "ready" && state.workspaces.length) {
    const list = sortedWorkspaces();
    const waiting = list.filter((ws) => kindOf(ws) === "approval");
    const busy = list.filter((ws) => kindOf(ws) === "working");
    const pool = waiting.length ? waiting : busy.length && Math.random() < 0.7 ? busy : list;
    const ws = pool[Math.floor(Math.random() * pool.length)];
    if (ws) mochiSayAt(ws, lineFor(kindOf(ws), ws));
  }
  setTimeout(chatter, 22000 + Math.random() * 23000);
};
setTimeout(chatter, 6000);
