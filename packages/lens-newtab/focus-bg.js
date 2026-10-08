// Modo foco (docs/mockups manual-20261008-foco, variante 3), en segundo plano: pomodoros de foco y descanso. Mientras
// hay foco, los sitios de la lista (x.com, instagram.com, web.whatsapp.com…) no cargan: declarativeNetRequest los
// manda a focus.html, la cuenta regresiva. En el descanso se abren solos. Lo carga background.js con importScripts.
"use strict";

const FOCUS_KEY = "lens-focus";
const FOCUS_ALARM = "lens-focus-tick";
const FOCUS_BYPASS_ALARM = "lens-focus-bypass";
const FOCUS_RULE_BASE = 9000;
const FOCUS_DEFAULT_SITES = ["x.com", "twitter.com", "instagram.com", "web.whatsapp.com"];
const FOCUS_BREAK_MIN = 5;
const FOCUS_LONG_BREAK_MIN = 15;
const FOCUS_ROUNDS = 4;
const FOCUS_BYPASS_MIN = 5;

// { status: "off" | "focus" | "break", minutes, label, round, startedAt, endsAt, sites, bypass: { [site]: until }, tries }
const readFocus = async () => {
  const saved = (await chrome.storage.local.get(FOCUS_KEY))[FOCUS_KEY] ?? {};
  return { status: "off", minutes: 25, label: "", round: 0, startedAt: 0, endsAt: 0, sites: FOCUS_DEFAULT_SITES, bypass: {}, tries: 0, quietDone: true, ...saved };
};
const writeFocus = (focus) => chrome.storage.local.set({ [FOCUS_KEY]: focus });

const cleanSite = (value) => {
  const text = String(value ?? "").trim().toLowerCase();
  try {
    return new URL(text.includes("://") ? text : `https://${text}`).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

// One redirect rule per blocked site (and its subdomains), skipping the ones you opened for 5 minutes.
const applyBlocking = async (focus) => {
  const current = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = current.filter((rule) => rule.id >= FOCUS_RULE_BASE && rule.id < FOCUS_RULE_BASE + 500).map((rule) => rule.id);
  const now = Date.now();
  const sites = focus.status === "focus" ? focus.sites.filter((site) => !(focus.bypass?.[site] > now)) : [];
  const addRules = sites.slice(0, 400).map((site, index) => ({
    id: FOCUS_RULE_BASE + index,
    priority: 1,
    action: { type: "redirect", redirect: { regexSubstitution: `${chrome.runtime.getURL("focus.html")}?site=${encodeURIComponent(site)}&to=\\0` } },
    condition: { regexFilter: `^https?://([^/]*\\.)?${site.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(/.*)?$`, resourceTypes: ["main_frame"] },
  }));
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules });
  // Tabs already open on a blocked site go to the countdown too.
  if (!sites.length) return;
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    const host = cleanSite(tab.url ?? "");
    const site = sites.find((candidate) => host === candidate || host.endsWith(`.${candidate}`));
    if (site && /^https?:/.test(tab.url)) chrome.tabs.update(tab.id, { url: `${chrome.runtime.getURL("focus.html")}?site=${encodeURIComponent(site)}&to=${encodeURIComponent(tab.url)}` }).catch(() => {});
  }
};

const focusNotify = (title, message) => chrome.notifications.create(`lens:focus:${Date.now()}`, { type: "basic", iconUrl: "icons/icon-128.png", title, message, priority: 1 });

const scheduleFocusAlarm = (focus) => {
  chrome.alarms.clear(FOCUS_ALARM);
  if (focus.status !== "off" && focus.endsAt) chrome.alarms.create(FOCUS_ALARM, { when: focus.endsAt });
};

const startFocus = async ({ minutes, label, sites } = {}) => {
  const previous = await readFocus();
  const length = [15, 25, 50, 90].includes(Number(minutes)) ? Number(minutes) : previous.minutes || 25;
  const now = Date.now();
  const focus = {
    ...previous,
    status: "focus",
    minutes: length,
    label: label !== undefined ? String(label).trim().slice(0, 80) : previous.label,
    sites: Array.isArray(sites) ? [...new Set(sites.map(cleanSite).filter(Boolean))] : previous.sites,
    round: previous.status === "break" ? previous.round + 1 : 1,
    startedAt: now,
    endsAt: now + length * 60000,
    bypass: {},
    tries: previous.status === "break" ? previous.tries : 0,
  };
  await writeFocus(focus);
  await applyBlocking(focus);
  scheduleFocusAlarm(focus);
  return focus;
};

const stopFocus = async () => {
  const focus = { ...(await readFocus()), status: "off", endsAt: 0, round: 0, bypass: {} };
  await writeFocus(focus);
  await applyBlocking(focus);
  scheduleFocusAlarm(focus);
  return focus;
};

// The end of a focus block starts its break (long after the 4th); the end of a break starts the next block.
const advanceFocus = async () => {
  const focus = await readFocus();
  if (focus.status === "focus") {
    const isLast = focus.round >= FOCUS_ROUNDS;
    const length = isLast ? FOCUS_LONG_BREAK_MIN : FOCUS_BREAK_MIN;
    const next = { ...focus, status: "break", startedAt: Date.now(), endsAt: Date.now() + length * 60000, bypass: {} };
    await writeFocus(next);
    await applyBlocking(next);
    scheduleFocusAlarm(next);
    focusNotify(`Terminaste el pomodoro ${focus.round}`, `${focus.minutes} min${focus.label ? ` en ${focus.label}` : ""}. Descanso de ${length} min: todo desbloqueado.`);
    return;
  }
  if (focus.status === "break") {
    if (focus.round >= FOCUS_ROUNDS) {
      await stopFocus();
      focusNotify("Ronda terminada", `${FOCUS_ROUNDS} pomodoros${focus.label ? ` en ${focus.label}` : ""}. Bien hecho.`);
      return;
    }
    const next = await startFocus({});
    focusNotify(`Pomodoro ${next.round} de ${FOCUS_ROUNDS}`, `Vuelve el foco por ${next.minutes} min. Los sitios bloqueados se cierran otra vez.`);
  }
};

// «Mantén para entrar igual»: that one site opens for 5 minutes and then is blocked again.
const bypassSite = async (site) => {
  const focus = await readFocus();
  if (focus.status !== "focus" || !focus.sites.includes(site)) return focus;
  const until = Date.now() + FOCUS_BYPASS_MIN * 60000;
  const next = { ...focus, bypass: { ...focus.bypass, [site]: until }, tries: focus.tries + 1 };
  await writeFocus(next);
  await applyBlocking(next);
  chrome.alarms.create(FOCUS_BYPASS_ALARM, { when: until + 500 });
  return next;
};

const countTry = async () => {
  const focus = await readFocus();
  if (focus.status === "focus") await writeFocus({ ...focus, tries: focus.tries + 1 });
};

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === FOCUS_ALARM) advanceFocus();
  if (alarm.name === FOCUS_BYPASS_ALARM) applyBlocking(await readFocus());
});
chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (!message?.type?.startsWith("focus-")) return;
  const run = {
    "focus-start": () => startFocus(message),
    "focus-stop": () => stopFocus(),
    "focus-skip": () => advanceFocus().then(readFocus),
    "focus-bypass": () => bypassSite(message.site),
    "focus-try": () => countTry().then(readFocus),
    "focus-get": () => readFocus(),
  }[message.type];
  if (!run) return;
  run().then(reply, () => reply(null));
  return true;
});
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "focus-toggle") return;
  const focus = await readFocus();
  if (focus.status === "off") {
    const next = await startFocus({});
    focusNotify("Foco", `${next.minutes} min. ${next.sites.join(", ")} quedan en pausa.`);
  } else {
    await stopFocus();
    focusNotify("Foco terminado", "Todo desbloqueado.");
  }
});
// If the browser was closed during a block, catch up on start.
const resumeFocus = async () => {
  const focus = await readFocus();
  if (focus.status !== "off" && focus.endsAt && focus.endsAt <= Date.now()) return advanceFocus();
  await applyBlocking(focus);
  scheduleFocusAlarm(focus);
};
chrome.runtime.onStartup.addListener(resumeFocus);
chrome.runtime.onInstalled.addListener(resumeFocus);
