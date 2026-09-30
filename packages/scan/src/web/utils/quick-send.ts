import { computed, signal } from "@preact/signals";
import { QUICK_SEND_COUNTDOWN_MS, QUICK_SEND_ENABLED_STORAGE_KEY } from "~web/constants";
import { type AgentationAnnotation, type DeliveryMode, sendAnnotationsToAgent } from "./agentation-server";
import { playEventSound } from "./agentation-sounds";
import { readLocalStorage, saveLocalStorage } from "./helpers";

export interface QuickSendOffer {
  annotation: AgentationAnnotation;
  destination: string;
  deadline: number | null;
  remainingMs: number;
}

export const signalQuickSend = /* @__PURE__ */ signal<QuickSendOffer | null>(null);
export const signalIsQuickSendVisible = /* @__PURE__ */ computed(() => signalQuickSend.value !== null);
export const signalQuickSendEnabled = /* @__PURE__ */ signal<boolean>(
  readLocalStorage<boolean>(QUICK_SEND_ENABLED_STORAGE_KEY) ?? true,
);

let countdownTimeoutId: number | undefined;
// Each annotation is offered once; polling sees it as "new" again after a remount and must not restart the countdown.
const offeredAnnotationIds = new Set<string>();

export const setQuickSendEnabled = (isEnabled: boolean) => {
  signalQuickSendEnabled.value = isEnabled;
  saveLocalStorage(QUICK_SEND_ENABLED_STORAGE_KEY, isEnabled);
};

const clearCountdown = () => {
  window.clearTimeout(countdownTimeoutId);
  countdownTimeoutId = undefined;
};

export const dismissQuickSend = () => {
  clearCountdown();
  signalQuickSend.value = null;
};

export const sendQuickOffer = async (deliveryMode: DeliveryMode) => {
  const offer = signalQuickSend.peek();
  if (!offer) return;
  dismissQuickSend();
  try {
    await sendAnnotationsToAgent([offer.annotation], offer.destination, deliveryMode);
    playEventSound("sent");
  } catch {
    playEventSound("error");
  }
};

const startCountdown = (remainingMs: number) => {
  clearCountdown();
  const offer = signalQuickSend.peek();
  if (!offer) return;
  signalQuickSend.value = { ...offer, deadline: Date.now() + remainingMs, remainingMs };
  countdownTimeoutId = window.setTimeout(() => void sendQuickOffer("ahora"), remainingMs);
};

export const pauseQuickSend = () => {
  const offer = signalQuickSend.peek();
  if (!offer?.deadline) return;
  clearCountdown();
  signalQuickSend.value = { ...offer, deadline: null, remainingMs: Math.max(0, offer.deadline - Date.now()) };
};

export const resumeQuickSend = () => {
  const offer = signalQuickSend.peek();
  if (!offer || offer.deadline) return;
  startCountdown(offer.remainingMs);
};

export const setQuickSendDestination = (destination: string) => {
  const offer = signalQuickSend.peek();
  if (offer) signalQuickSend.value = { ...offer, destination };
};

// Annotations created by the lens itself (mockups, recordings, alarms) already carry a destination and are skipped.
export const offerQuickSend = (annotation: AgentationAnnotation, destination: string) => {
  if (!signalQuickSendEnabled.peek() || annotation.attributes?.destino) return;
  if (offeredAnnotationIds.has(annotation.id)) return;
  offeredAnnotationIds.add(annotation.id);
  signalQuickSend.value = {
    annotation,
    destination,
    deadline: null,
    remainingMs: QUICK_SEND_COUNTDOWN_MS,
  };
  startCountdown(QUICK_SEND_COUNTDOWN_MS);
};
