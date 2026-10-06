import { useEffect, useRef } from "react";
import { notify } from "@/components/notify/notify";
import { useNotifyStore } from "@/components/notify/notify-store";
import { useGoToView } from "@/hooks/use-go-to-view";
import { useLiveEvent } from "@/live/use-live-event";
import { queryClient } from "@/query-client";
import { agentsRequest } from "../agents-api";
import { TRAIN_OFFERS_SHOWN, TRAIN_POLL_MS } from "../agents-constants";
import { AGENTS_KEY, agentLibraryQuery, receiveMentor, refreshAgentData } from "../agents-queries";
import { agentsActions } from "../agents-store";
import type { Agent, TrainJob, TrainOffer } from "../agents-types";
import { escapeHtml } from "../utils/escape-html";
import { gemColor } from "../utils/gem-color";
import { isMentorState } from "../utils/is-mentor-state";
import { plural } from "../utils/plural";

interface OfferEntry {
  offer: TrainOffer;
  selected: Set<string>;
}

const OFFER_PREFIX = "train-offer-";
const offers = new Map<string, OfferEntry>();
const jobs = new Map<string, string>();

const agentOf = (agentId: string) =>
  queryClient.getQueryData<Agent[]>(AGENTS_KEY)?.find((agent) => agent.id === agentId);
const agentNameOf = (agentId: string) => agentOf(agentId)?.name ?? agentId;
const dismissOffer = (runId: string) =>
  void agentsRequest(`/mentor/offers/${encodeURIComponent(runId)}/dismiss`, {
    method: "POST",
  }).catch(() => {});

const offerBody = (entry: OfferEntry) =>
  `<span class="train-offer">${entry.offer.agentIds
    .map(
      (agentId) =>
        `<label class="train-agent"><input type="checkbox" data-train-run="${escapeHtml(entry.offer.runId)}" data-train-agent="${escapeHtml(agentId)}"${entry.selected.has(agentId) ? " checked" : ""}><span class="train-av" style="background: ${gemColor(agentOf(agentId)?.avatar?.color)}"></span>${escapeHtml(agentNameOf(agentId))}</label>`,
    )
    .join("")}</span>`;

const isTrainOffer = (value: unknown): value is TrainOffer =>
  typeof value === "object" &&
  value !== null &&
  "runId" in value &&
  "agentIds" in value &&
  Array.isArray(value.agentIds);
const isTrainJob = (value: unknown): value is TrainJob =>
  typeof value === "object" && value !== null && "id" in value && "state" in value;

// "¿Mandarlos al Mentor a entrenar?": when a run that used agents ends (with "Sugerir entrenamiento al terminar" on),
// a notice with a box per agent. Either answer closes the offer on the server, so it never shows again for that run.
// Mounted once in the shell, outside the Agentes view, like the legacy did globally.
export const MentorTrainingHost = () => {
  const goToView = useGoToView();
  const openAgentPage = useRef((_agentId: string) => {});
  openAgentPage.current = (agentId: string) => {
    agentsActions().setMode("doc");
    agentsActions().select(agentId);
    void goToView("agents");
  };

  const finishJob = (job: TrainJob) => {
    const noticeId = jobs.get(job.id);
    if (!noticeId) return;
    jobs.delete(job.id);
    if (job.state === "error")
      return notify({
        id: noticeId,
        kind: "error",
        title: "El Mentor no terminó",
        body: escapeHtml(job.error ?? ""),
        persistent: true,
      });
    const stats = Object.entries(job.report?.perAgent ?? {});
    const parts = stats.map(([agentId, agentStats]) => {
      const what = !agentStats.calls
        ? "no lo llamaste en esta sesión"
        : [
            agentStats.suggestions && plural(agentStats.suggestions, "sugerencia", "sugerencias"),
            agentStats.comments && `${agentStats.comments} en espera de otra sesión`,
          ]
            .filter(Boolean)
            .join(" y ") || "sin cambios";
      return `<a href="#" data-open-agent="${escapeHtml(agentId)}">${escapeHtml(agentNameOf(agentId))}</a>: ${what}`;
    });
    const withSuggestions = stats.filter(([, agentStats]) => agentStats.suggestions);
    const total = withSuggestions.reduce((sum, [, agentStats]) => sum + agentStats.suggestions, 0);
    const [firstWithSuggestions] = withSuggestions;
    const title =
      total && firstWithSuggestions
        ? `${plural(total, "sugerencia", "sugerencias")} para ${agentNameOf(firstWithSuggestions[0])}${withSuggestions.length > 1 ? ` y ${withSuggestions.length - 1} más` : ""}`
        : "El Mentor terminó sin sugerencias";
    notify({
      id: noticeId,
      kind: "mentor",
      title,
      body: parts.join(" · "),
      persistent: true,
      actions: (withSuggestions.length ? withSuggestions : stats).slice(0, 2).map(([agentId]) => ({
        label: `Ver ${agentNameOf(agentId)}`,
        run: () => openAgentPage.current(agentId),
      })),
    });
    if (document.body.dataset.view === "agents") void refreshAgentData();
  };

  const pollJob = (jobId: string) =>
    window.setTimeout(async () => {
      if (!jobs.has(jobId)) return;
      const job = await agentsRequest<TrainJob>(`/mentor/jobs/${jobId}`).catch(() => null);
      if (job && job.state !== "running") return finishJob(job);
      pollJob(jobId);
    }, TRAIN_POLL_MS);

  const startTraining = async (entry: OfferEntry) => {
    const agentIds = entry.offer.agentIds.filter((agentId) => entry.selected.has(agentId));
    const noticeId = `train-job-${entry.offer.runId}`;
    if (!agentIds.length) {
      notify({
        id: noticeId,
        kind: "error",
        title: "No elegiste ningún agente",
        body: "Marca al menos uno para entrenarlo.",
      });
      offers.delete(entry.offer.runId);
      return showOffer(entry.offer);
    }
    notify({
      id: noticeId,
      kind: "mentor",
      title: "El Mentor está entrenando…",
      body: `${escapeHtml(agentIds.map(agentNameOf).join(", "))} · con esta sesión`,
      persistent: true,
    });
    try {
      const job = await agentsRequest<TrainJob>("/mentor/train", {
        method: "POST",
        body: { sessionId: entry.offer.sessionId, agentIds, runId: entry.offer.runId },
      });
      jobs.set(job.id, noticeId);
      pollJob(job.id);
    } catch (error) {
      notify({
        id: noticeId,
        kind: "error",
        title: "El Mentor no pudo entrenar",
        body: escapeHtml(error instanceof Error ? error.message : ""),
        persistent: true,
      });
    }
  };

  const showOffer = async (offer: TrainOffer) => {
    if (!offer.runId || offers.has(offer.runId)) return;
    if (!queryClient.getQueryData(AGENTS_KEY))
      await queryClient.fetchQuery(agentLibraryQuery).catch(() => []);
    const entry: OfferEntry = { offer, selected: new Set(offer.agentIds) };
    offers.set(offer.runId, entry);
    const count = offer.agentIds.length;
    notify({
      id: `${OFFER_PREFIX}${offer.runId}`,
      kind: "mentor",
      title: `Usaste ${count === 1 ? "1 agente" : `${count} agentes`} en esta tarea · ¿Mandarlos al Mentor a entrenar?`,
      body: offerBody(entry),
      persistent: true,
      actions: [
        { label: "Entrenar", tone: "primary", run: () => void startTraining(entry) },
        { label: "Ahora no", run: () => dismissOffer(offer.runId) },
      ],
    });
  };

  const handlers = useRef({ showOffer, finishJob });
  handlers.current = { showOffer, finishJob };

  useLiveEvent("mentor", (event) => {
    if (isMentorState(event.state)) receiveMentor(event.state);
  });
  useLiveEvent("mentor-offer", (event) => {
    if (isTrainOffer(event.offer)) void handlers.current.showOffer(event.offer);
  });
  useLiveEvent("mentor-train", (event) => {
    if (isTrainJob(event.job)) handlers.current.finishJob(event.job);
  });

  useEffect(() => {
    void agentsRequest<TrainOffer[]>("/mentor/offers")
      .then((pendingOffers) =>
        pendingOffers
          .slice(-TRAIN_OFFERS_SHOWN)
          .forEach((offer) => void handlers.current.showOffer(offer)),
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onChange = (event: Event) => {
      const box =
        event.target instanceof HTMLInputElement
          ? event.target.closest<HTMLInputElement>("[data-train-agent]")
          : null;
      const entry = box?.dataset.trainRun ? offers.get(box.dataset.trainRun) : undefined;
      const agentId = box?.dataset.trainAgent;
      if (!box || !entry || !agentId) return;
      if (box.checked) entry.selected.add(agentId);
      else entry.selected.delete(agentId);
      // The notices re-render from their stored body: keep it in step with the boxes.
      const noticeId = `${OFFER_PREFIX}${entry.offer.runId}`;
      const body = offerBody(entry);
      useNotifyStore.setState((current) => ({
        composerNotices: current.composerNotices.map((notice) =>
          notice.id === noticeId ? { ...notice, body } : notice,
        ),
        toasts: current.toasts.map((notice) =>
          notice.id === noticeId ? { ...notice, body } : notice,
        ),
      }));
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const link = target?.closest<HTMLElement>("[data-open-agent]");
      if (link?.dataset.openAgent) {
        event.preventDefault();
        return openAgentPage.current(link.dataset.openAgent);
      }
      // Closing the offer with ✕ counts as "Ahora no".
      const closed = target?.closest<HTMLElement>(`[data-notice-dismiss^="${OFFER_PREFIX}"]`);
      if (closed?.dataset.noticeDismiss)
        dismissOffer(closed.dataset.noticeDismiss.slice(OFFER_PREFIX.length));
    };
    document.addEventListener("change", onChange);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("change", onChange);
      document.removeEventListener("click", onClick);
    };
  }, []);

  return null;
};
