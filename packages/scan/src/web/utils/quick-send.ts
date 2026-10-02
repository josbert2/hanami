import { computed, signal } from "@preact/signals";
import { QUICK_SEND_COUNTDOWN_MS, QUICK_SEND_ENABLED_STORAGE_KEY } from "~web/constants";
import {
  type AgentationAnnotation,
  type DeliveryMode,
  sendAnnotationsToAgent,
} from "./agentation-server";
import { playEventSound } from "./agentation-sounds";
import { readLocalStorage, saveLocalStorage } from "./helpers";
import { sendAnnotationToClaudeDesign } from "./send-to-claude-design";
import { isEmbeddedInMobileLab, postToLensApp } from "./is-embedded-in-mobile-lab";

export interface QuickSendOffer {
  annotation: AgentationAnnotation;
  destination: string;
  // The kit picked for it when the lens asks which one (otherwise the session gets the kit of its kind).
  kitId: string | null;
  deadline: number | null;
  remainingMs: number;
}

export const signalQuickSend = /* @__PURE__ */ signal<QuickSendOffer | null>(null);
export const signalIsQuickSendVisible = /* @__PURE__ */ computed(
  () => signalQuickSend.value !== null,
);
export const signalQuickSendEnabled = /* @__PURE__ */ signal<boolean>(
  readLocalStorage<boolean>(QUICK_SEND_ENABLED_STORAGE_KEY) ?? true,
);

// Cada anotación se ofrece una sola vez; el polling la vuelve a ver "nueva" tras un remount y no debe re-ofrecerla.
const offeredAnnotationIds = new Set<string>();

export const setQuickSendEnabled = (isEnabled: boolean) => {
  signalQuickSendEnabled.value = isEnabled;
  saveLocalStorage(QUICK_SEND_ENABLED_STORAGE_KEY, isEnabled);
};

export const dismissQuickSend = () => {
  signalQuickSend.value = null;
};

export const sendQuickOffer = async (deliveryMode: DeliveryMode) => {
  const offer = signalQuickSend.peek();
  if (!offer) return;
  dismissQuickSend();
  try {
    await sendAnnotationsToAgent(
      [offer.annotation],
      offer.destination,
      deliveryMode,
      offer.kitId ? { kitId: offer.kitId } : {},
    );
    playEventSound("sent");
  } catch {
    playEventSound("error");
  }
};

export const sendQuickOfferToClaudeDesign = async () => {
  const offer = signalQuickSend.peek();
  if (!offer) return;
  dismissQuickSend();
  try {
    await sendAnnotationToClaudeDesign(offer.annotation, offer.destination);
  } catch {
    playEventSound("error");
  }
};

// Antes había una cuenta regresiva que, al llegar a cero, enviaba sola la
// anotación (`sendQuickOffer("ahora")`). Eso hacía que anotaciones se fueran a
// la sesión sin que nadie apretara Enviar. Ahora la oferta sólo espera el clic:
// se queda visible hasta que se elige Enviar / A la cola / Después. `pause` y
// `resume` quedan como no-op para no romper a quien las llama.
export const pauseQuickSend = () => {};
export const resumeQuickSend = () => {};

export const setQuickSendKit = (kitId: string | null) => {
  const offer = signalQuickSend.peek();
  if (offer) signalQuickSend.value = { ...offer, kitId };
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
  // Inside the Lens app the countdown and the destination belong to the app, which sends it itself.
  if (isEmbeddedInMobileLab()) {
    postToLensApp({ type: "new-annotation", id: annotation.id, comment: annotation.comment ?? "" });
    return;
  }
  signalQuickSend.value = {
    annotation,
    destination,
    kitId: null,
    deadline: null,
    remainingMs: QUICK_SEND_COUNTDOWN_MS,
  };
};
