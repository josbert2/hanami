import { useQuery, useQueryClient } from "@tanstack/react-query";
import { memo, useLayoutEffect, useRef, useState } from "react";
import type { Run } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { relativeTime } from "@/utils/relative-time";
import {
  MOCKUP_MODE_LABELS,
  MOCKUP_PREVIEW_WIDTH_PX,
  MOCKUP_TAB_SCROLL_MARGIN_PX,
  MOCKUP_VARIANTS,
} from "./side-panel-constants";
import { mockupsQuery } from "./side-panel-queries";
import type { Mockup, MockupGroup } from "./side-panel-types";
import { useShowRun } from "./use-show-run";
import { composerSetting } from "./utils/composer-setting";
import { errorMessage } from "./utils/error-message";
import { sendJson } from "./utils/send-json";

interface MockupRunBody {
  action: "implement" | "vary" | "new";
  mockupId?: string;
  variant?: string;
  change?: string;
  request?: string;
}

interface MockupCardProps {
  mockup: Mockup;
  isPickingVariant: boolean;
  isVarying: boolean;
  onImplement: (mockup: Mockup) => void;
  onVariant: (mockup: Mockup, variant: string) => void;
  onToggleVary: (mockup: Mockup) => void;
  onVary: (mockup: Mockup, change: string) => void;
}

// "Todos" goes by workspace: the one you're in first, then the rest by their latest mockup, the unfiled ones last.
const mockupGroups = (mockups: Mockup[]) => {
  const groups = new Map<string, MockupGroup>();
  for (const mockup of mockups) {
    const key = mockup.workspaceId ?? "";
    const group = groups.get(key) ?? {
      id: key,
      name: mockup.workspaceName ?? "Sin workspace",
      isCurrent: Boolean(mockup.isThisProject),
      items: [],
    };
    group.items.push(mockup);
    groups.set(key, group);
  }
  const rank = (group: MockupGroup) => (group.isCurrent ? 0 : group.id ? 1 : 2);
  return [...groups.values()].sort(
    (first, second) =>
      rank(first) - rank(second) ||
      (second.items[0]?.createdAt ?? 0) - (first.items[0]?.createdAt ?? 0),
  );
};

const MockupCard = memo(
  ({
    mockup,
    isPickingVariant,
    isVarying,
    onImplement,
    onVariant,
    onToggleVary,
    onVary,
  }: MockupCardProps) => {
    const changeRef = useRef<HTMLInputElement>(null);
    return (
      <article className="mockup-card" data-mockup={mockup.id}>
        <a
          className="mockup-thumb"
          href={`/api/mockups/${mockup.id}`}
          target="_blank"
          rel="noopener"
          title="Abrir el mockup"
        >
          <iframe
            src={`/api/mockups/${mockup.id}`}
            loading="lazy"
            tabIndex={-1}
            title={mockup.request}
          ></iframe>
        </a>
        <p className="mockup-title">{mockup.request}</p>
        <span className="gh-meta">
          {MOCKUP_MODE_LABELS[mockup.mode] ?? mockup.mode} · {relativeTime(mockup.createdAt)}
          {mockup.madeBy ? ` · ${mockup.madeBy}` : ""}
        </span>
        <div className="mockup-actions">
          <button
            type="button"
            className="gh-fix"
            data-mockup-implement=""
            onClick={() => onImplement(mockup)}
          >
            Pasar al código
          </button>
          <button
            type="button"
            className="gh-fix is-quiet"
            data-mockup-vary=""
            onClick={() => onToggleVary(mockup)}
          >
            Variar
          </button>
        </div>
        {isPickingVariant ? (
          <div className="mockup-variants">
            <span className="gh-meta">¿Cuál paso al código?</span>
            {MOCKUP_VARIANTS.map((variant) => (
              <button
                key={variant}
                type="button"
                className="gh-fix is-quiet"
                data-mockup-variant={variant}
                onClick={() => onVariant(mockup, variant)}
              >
                {variant}
              </button>
            ))}
          </div>
        ) : null}
        {isVarying ? (
          <form
            className="mockup-vary"
            data-mockup-vary-form=""
            onSubmit={(event) => {
              event.preventDefault();
              const change = changeRef.current?.value.trim();
              if (change) onVary(mockup, change);
            }}
          >
            <input
              type="text"
              placeholder="Qué cambio: más compacto, el botón a la derecha…"
              data-mockup-change=""
              autoFocus
              ref={changeRef}
            />
            <button type="submit" className="gh-fix">
              Pedir
            </button>
          </form>
        ) : null}
      </article>
    );
  },
);

// Mockups: the lens's mockups for this project (or all), with their live preview, turned into requests: pass to code
// (picking a variant when there are three), a new version with a change, or a new mockup.
export const MockupsSurface = ({
  workspaceId,
  isActive,
}: {
  workspaceId: string | null;
  isActive: boolean;
}) => {
  const queryClient = useQueryClient();
  const showRun = useShowRun();
  const mockups = useQuery({
    ...mockupsQuery(workspaceId ?? ""),
    enabled: Boolean(workspaceId) && isActive,
  });
  const [chosenScope, setChosenScope] = useState<string | null>(null);
  const [varyId, setVaryId] = useState<string | null>(null);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<HTMLInputElement>(null);
  const list = mockups.data ?? [];
  const ownCount = list.filter((mockup) => mockup.isThisProject).length;
  const groups = mockupGroups(list);
  const scope = chosenScope ?? (mockups.data ? (ownCount ? "project" : "all") : "all");
  const groupScope = scope.startsWith("group:")
    ? groups.find((group) => `group:${group.id}` === scope)
    : undefined;
  const isProject = scope === "project";
  const shown = isProject
    ? list.filter((mockup) => mockup.isThisProject)
    : groupScope
      ? groupScope.items
      : list;

  // The preview is the mockup at desktop width, scaled to fill its card exactly; the selected tab slides into view.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const fit = () => {
      for (const thumb of container.querySelectorAll<HTMLElement>(".mockup-thumb"))
        thumb
          .querySelector("iframe")
          ?.style.setProperty("transform", `scale(${thumb.clientWidth / MOCKUP_PREVIEW_WIDTH_PX})`);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    return () => observer.disconnect();
  }, [mockups.data, scope]);
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const selected = strip?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (
      strip &&
      selected &&
      (selected.offsetLeft < strip.scrollLeft ||
        selected.offsetLeft + selected.offsetWidth > strip.scrollLeft + strip.clientWidth)
    )
      strip.scrollLeft = selected.offsetLeft - MOCKUP_TAB_SCROLL_MARGIN_PX;
  }, [scope]);

  const runMockup = async (body: MockupRunBody) => {
    if (!workspaceId || isBusy) return;
    setIsBusy(true);
    const run = await sendJson<Run>(`/workspaces/${workspaceId}/mockups/run`, "POST", {
      ...body,
      model: composerSetting("model"),
    }).catch((error: unknown) => ({ error: errorMessage(error) }));
    setIsBusy(false);
    setVaryId(null);
    setVariantId(null);
    if ("error" in run)
      return notify({ kind: "error", title: "No se pudo abrir la sesión", body: run.error });
    void queryClient.invalidateQueries({ queryKey: mockupsQuery(workspaceId).queryKey });
    showRun(run);
  };
  const implement = (mockup: Mockup) => {
    if (mockup.mode === "variantes")
      return setVariantId((current) => (current === mockup.id ? null : mockup.id));
    void runMockup({ action: "implement", mockupId: mockup.id });
  };
  const cardProps = {
    onImplement: implement,
    onVariant: (mockup: Mockup, variant: string) =>
      void runMockup({ action: "implement", mockupId: mockup.id, variant }),
    onToggleVary: (mockup: Mockup) =>
      setVaryId((current) => (current === mockup.id ? null : mockup.id)),
    onVary: (mockup: Mockup, change: string) =>
      void runMockup({ action: "vary", mockupId: mockup.id, change }),
  };
  const card = (mockup: Mockup) => (
    <MockupCard
      key={mockup.id}
      mockup={mockup}
      isPickingVariant={variantId === mockup.id}
      isVarying={varyId === mockup.id}
      {...cardProps}
    />
  );
  const tab = (value: string, label: string, count: number) => (
    <button
      key={value}
      type="button"
      role="tab"
      data-mockup-scope={value}
      aria-selected={scope === value}
      onClick={() => setChosenScope(value)}
    >
      {label}
      <span className="tab-count">{count}</span>
    </button>
  );

  return (
    <div className="surface-mockups" id="surface-mockups" ref={containerRef}>
      {mockups.data ? (
        <>
          <form
            className="mockup-new"
            data-mockup-new=""
            onSubmit={(event) => {
              event.preventDefault();
              const request = requestRef.current?.value.trim();
              if (request) void runMockup({ action: "new", request });
            }}
          >
            <input
              type="text"
              placeholder="Pídele un mockup: el vacío de Facturas, otra tarjeta de precios…"
              data-mockup-request=""
              ref={requestRef}
            />
            <button type="submit" className="gh-fix">
              {isBusy ? "Abriendo…" : "Armar"}
            </button>
          </form>
          <div className="mockup-scope tabs-strip" role="tablist" ref={stripRef}>
            {tab("project", "Este workspace", ownCount)}
            {tab("all", "Todos", list.length)}
            {groups.map((group) => tab(`group:${group.id}`, group.name, group.items.length))}
          </div>
          {!shown.length ? (
            <p className="gh-none">
              {isProject
                ? "Este workspace todavía no tiene mockups. Pide uno arriba."
                : "Todavía no hay mockups."}
            </p>
          ) : isProject || groupScope ? (
            <div className="mockup-grid">{shown.map(card)}</div>
          ) : (
            groups.map((group) => (
              <section key={group.id} className={`mockup-group${group.id ? "" : " is-unfiled"}`}>
                <h3 className="mockup-group-head">
                  <span>{group.name}</span>
                  {group.isCurrent ? <em>Este</em> : null}
                  <b>{group.items.length}</b>
                </h3>
                <div className="mockup-grid">{group.items.map(card)}</div>
              </section>
            ))
          )}
        </>
      ) : null}
    </div>
  );
};
