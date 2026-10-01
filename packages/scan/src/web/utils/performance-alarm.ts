import { signal } from "@preact/signals";
import type { FiberRenders } from "~core/notifications/performance";
import { type SlowdownEvent, toolbarEventStore } from "~core/notifications/event-tracking";
import {
  AGENTATION_PORTAL_SELECTOR,
  PERFORMANCE_ALARM_AUTO_SEND_STORAGE_KEY,
  PERFORMANCE_ALARM_ENABLED_STORAGE_KEY,
  PERFORMANCE_ALARM_COOLDOWN_MS,
  PERFORMANCE_ALARM_LATENCY_MS,
  PERFORMANCE_ALARM_SENT_STORAGE_KEY,
  PERFORMANCE_ALARM_TOP_COMPONENTS,
} from "~web/constants";
import { createAnnotation, DELIVERY_MODE_ATTRIBUTE, type DeliveryMode } from "./agentation-server";
import { playEventSound } from "./agentation-sounds";
import { readLocalStorage, saveLocalStorage } from "./helpers";

export interface SlowComponent {
  name: string;
  selfTimeMs: number;
  renderCount: number;
}

export interface PerformanceAlarm {
  key: string;
  kind: "interaccion" | "render";
  latencyMs: number;
  fps: number | null;
  trigger: string;
  components: Array<SlowComponent>;
  pagePath: string;
  detectedAt: string;
}

export const PERFORMANCE_ALARM_TYPE = "rendimiento";
const PERFORMANCE_DETAIL_ATTRIBUTE = "rendimiento";

export const signalPerformanceAlarm = /* @__PURE__ */ signal<PerformanceAlarm | null>(null);
export const signalPerformanceAutoSend = /* @__PURE__ */ signal<boolean>(
  readLocalStorage<boolean>(PERFORMANCE_ALARM_AUTO_SEND_STORAGE_KEY) ?? false,
);

// Off unless you turn it on: the slow-render popup is useful while profiling and noise the rest of the time.
export const signalPerformanceAlarmEnabled = /* @__PURE__ */ signal<boolean>(
  readLocalStorage<boolean>(PERFORMANCE_ALARM_ENABLED_STORAGE_KEY) ?? false,
);

export const setPerformanceAlarmEnabled = (isEnabled: boolean) => {
  signalPerformanceAlarmEnabled.value = isEnabled;
  saveLocalStorage(PERFORMANCE_ALARM_ENABLED_STORAGE_KEY, isEnabled);
  if (!isEnabled) signalPerformanceAlarm.value = null;
};

export const setPerformanceAutoSend = (isEnabled: boolean) => {
  signalPerformanceAutoSend.value = isEnabled;
  saveLocalStorage(PERFORMANCE_ALARM_AUTO_SEND_STORAGE_KEY, isEnabled);
};

export const SILENCE_FOREVER = "siempre";

export type SilenceDuration = number | typeof SILENCE_FOREVER;

// Each alarm key maps to the time it can show again; "forever" is stored as null.
const readSilencedAlarms = () =>
  readLocalStorage<Record<string, number | null>>(PERFORMANCE_ALARM_SENT_STORAGE_KEY) ?? {};

export const signalSilencedForeverCount = /* @__PURE__ */ signal(
  Object.values(readSilencedAlarms()).filter((silencedUntil) => silencedUntil === null).length,
);

const silenceAlarm = (alarmKey: string, duration: SilenceDuration) => {
  const now = Date.now();
  const activeSilences = Object.fromEntries(
    Object.entries(readSilencedAlarms()).filter(
      ([, silencedUntil]) => silencedUntil === null || silencedUntil > now,
    ),
  );
  const silencedAlarms = {
    ...activeSilences,
    [alarmKey]: duration === SILENCE_FOREVER ? null : now + duration,
  };
  saveLocalStorage(PERFORMANCE_ALARM_SENT_STORAGE_KEY, silencedAlarms);
  signalSilencedForeverCount.value = Object.values(silencedAlarms).filter(
    (silencedUntil) => silencedUntil === null,
  ).length;
};

const isSilenced = (alarmKey: string) => {
  const silencedAlarms = readSilencedAlarms();
  if (!(alarmKey in silencedAlarms)) return false;
  const silencedUntil = silencedAlarms[alarmKey];
  return silencedUntil === null || silencedUntil > Date.now();
};

export const clearSilencedAlarms = () => {
  saveLocalStorage(PERFORMANCE_ALARM_SENT_STORAGE_KEY, {});
  signalSilencedForeverCount.value = 0;
};

// Agentation and the lens render inside the page too; their components are not the app's problem.
const isToolingElement = (element: Element | undefined) =>
  !element ||
  element.getRootNode() instanceof ShadowRoot ||
  Boolean(element.closest(AGENTATION_PORTAL_SELECTOR));

const TOOLING_COMPONENT_PATTERN = /^(PageFeedbackToolbar|Agentation)/;

const isToolingComponent = (name: string, fiberRender: FiberRenders[string]) =>
  TOOLING_COMPONENT_PATTERN.test(name) ||
  Array.from(fiberRender.parents).some((parentName) =>
    TOOLING_COMPONENT_PATTERN.test(parentName),
  ) ||
  (fiberRender.nodeInfo.length > 0 &&
    fiberRender.nodeInfo.every((node) => isToolingElement(node.element)));

const readSlowComponents = (fiberRenders: FiberRenders): Array<SlowComponent> =>
  Object.entries(fiberRenders)
    .filter(([name, fiberRender]) => !isToolingComponent(name, fiberRender))
    .map(([name, fiberRender]) => ({
      name,
      selfTimeMs: Math.round(fiberRender.selfTime),
      renderCount: fiberRender.renderCount,
    }))
    .sort((first, second) => second.selfTimeMs - first.selfTimeMs)
    .slice(0, PERFORMANCE_ALARM_TOP_COMPONENTS);

const buildAlarm = (slowdownEvent: SlowdownEvent): PerformanceAlarm | null => {
  const latencyMs = Math.round(slowdownEvent.data.meta.latency);
  if (latencyMs < PERFORMANCE_ALARM_LATENCY_MS) return null;
  const isInteraction = slowdownEvent.kind === "interaction";
  const components = readSlowComponents(
    isInteraction
      ? slowdownEvent.data.meta.detailedTiming.fiberRenders
      : slowdownEvent.data.meta.fiberRenders,
  );
  const trigger = isInteraction
    ? `${slowdownEvent.data.meta.detailedTiming.interactionType === "keyboard" ? "Tecla" : "Clic"} en ${slowdownEvent.data.meta.detailedTiming.componentName}`
    : "Render sin interacción";
  const pagePath = window.location.pathname;
  const mainComponent = components[0]?.name ?? trigger;
  return {
    key: `${pagePath}|${mainComponent}`,
    kind: isInteraction ? "interaccion" : "render",
    latencyMs,
    fps: isInteraction ? null : Math.round(slowdownEvent.data.meta.fps),
    trigger,
    components,
    pagePath,
    detectedAt: new Date().toISOString(),
  };
};

const formatAlarmDetail = (alarm: PerformanceAlarm) =>
  [
    "**Alarma de rendimiento (react-scan):**",
    `- ${alarm.trigger}: ${alarm.latencyMs} ms${alarm.fps === null ? "" : ` · ${alarm.fps} FPS`}`,
    `- Página: ${alarm.pagePath}`,
    "- Componentes con más tiempo propio en ese momento:",
    ...alarm.components.map(
      (component) =>
        `  - ${component.name}: ${component.selfTimeMs} ms en ${component.renderCount} render${component.renderCount === 1 ? "" : "s"}`,
    ),
    "Busca por qué se re-renderizan (props nuevas en cada render, contexto que cambia, listas sin memo) y arréglalo sin cambiar lo que se ve.",
  ].join("\n");

export const sendPerformanceAlarm = async (
  alarm: PerformanceAlarm,
  destination: string,
  deliveryMode: DeliveryMode,
) => {
  const mainComponent = alarm.components[0]?.name ?? "la página";
  await createAnnotation({
    comment: `Render lento: ${mainComponent} tardó ${alarm.latencyMs} ms. Encuentra la causa y arréglalo.`,
    element: mainComponent,
    elementPath: alarm.pagePath,
    attributes: {
      tipo: PERFORMANCE_ALARM_TYPE,
      destino: destination,
      enviadoEn: new Date().toISOString(),
      [DELIVERY_MODE_ATTRIBUTE]: deliveryMode,
      [PERFORMANCE_DETAIL_ATTRIBUTE]: formatAlarmDetail(alarm),
    },
  });
  silenceAlarm(alarm.key, PERFORMANCE_ALARM_COOLDOWN_MS);
  playEventSound("sent");
  if (signalPerformanceAlarm.peek()?.key === alarm.key) signalPerformanceAlarm.value = null;
};

export const dismissPerformanceAlarm = (
  duration: SilenceDuration = PERFORMANCE_ALARM_COOLDOWN_MS,
) => {
  const alarm = signalPerformanceAlarm.peek();
  if (alarm) silenceAlarm(alarm.pagePath, duration);
  signalPerformanceAlarm.value = null;
};

export const startPerformanceAlarm = (readDestination: () => string) =>
  toolbarEventStore.getState().actions.addListener((slowdownEvent) => {
    const alarm = buildAlarm(slowdownEvent);
    if (!alarm || isSilenced(alarm.pagePath) || isSilenced(alarm.key)) return;
    if (signalPerformanceAutoSend.peek()) {
      void sendPerformanceAlarm(alarm, readDestination(), "cola").catch(() => {
        signalPerformanceAlarm.value = alarm;
      });
      return;
    }
    const currentAlarm = signalPerformanceAlarm.peek();
    if (!currentAlarm || alarm.latencyMs > currentAlarm.latencyMs)
      signalPerformanceAlarm.value = alarm;
  });
