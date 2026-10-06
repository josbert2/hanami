import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { dayLabel } from "@/components/views/notes/utils/day-label";
import { AttachmentCard } from "./attachment-card";
import { ATTACHMENT_FILTERS, ATTACHMENTS_QUERY_KEY, GHOST_CARDS, KIND_FILTERS, OLD_AFTER_MS } from "./attachments-constants";
import { SearchIcon } from "./attachments-icons";
import type { Attachment, AttachmentAction, AttachmentFilter, AttachmentGroup, AttachmentSort } from "./attachments-types";
import { attachmentFileUrl } from "./utils/attachment-file-url";
import { formatBytes } from "./utils/format-bytes";

const attachmentsQuery = queryOptions({
  queryKey: ATTACHMENTS_QUERY_KEY,
  queryFn: async ({ signal }) => {
    const list = await apiRequest<unknown>("/attachments", { signal });
    if (!Array.isArray(list)) throw new Error("Respuesta inesperada");
    const attachments: Attachment[] = list;
    return attachments;
  },
  staleTime: 0,
  retry: false,
});

// An old server without this route answers "Ruta desconocida": it shows up after Workspaces restarts.
const loadErrorText = (error: Error) => (/desconocida|404/i.test(error.message) ? "El servidor todavía no tiene esta vista: aparece cuando Workspaces se reinicie." : error.message);

const groupByDay = (items: Attachment[]) => {
  const groups = new Map<string, AttachmentGroup>();
  for (const item of items) {
    const key = new Date(item.at).toDateString();
    const group = groups.get(key) ?? { label: dayLabel(item.at), items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
};

interface PendingQuestion {
  names: string[];
  one: Attachment | undefined;
  size: number;
}

const totalSize = (items: Attachment[]) => items.reduce((sum, item) => sum + item.size, 0);

const EmptyArt = () => (
  <div className="av-empty-art">
    <span />
    <span />
    <span />
  </div>
);

// Adjuntos: every file sent from the composer (dropped, pasted or picked), to look through and clear out. A grid
// grouped by day with a preview for images, filters by kind and age, and deletes that always ask first in a bar at the
// bottom, saying what goes and how much it weighs, because a deleted attachment does not come back.
export const AttachmentsView = () => {
  const queryClient = useQueryClient();
  const { data, error, isPending } = useQuery({ ...attachmentsQuery, refetchOnMount: "always" });
  const items = error ? [] : (data ?? []);
  const [filter, setFilter] = useState<AttachmentFilter>("all");
  const [sort, setSort] = useState<AttachmentSort>("recent");
  const [searchText, setSearchText] = useState("");
  const [isSelecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState<string[] | null>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const { mutateAsync: deleteAttachment } = useMutation({ mutationFn: (name: string) => apiRequest<unknown>(`/attachments/${encodeURIComponent(name)}`, { method: "DELETE" }) });

  const existingSelected = selected.filter((name) => items.some((item) => item.name === name));
  const query = searchText.trim().toLowerCase();
  const sizeOf = (names: string[]) => totalSize(items.filter((item) => names.includes(item.name)));
  const now = Date.now();
  const matches = (item: Attachment) => {
    if (filter === "old" && now - item.at < OLD_AFTER_MS) return false;
    if (KIND_FILTERS.includes(filter) && item.kind !== filter) return false;
    return !query || item.original.toLowerCase().includes(query);
  };
  const filtered = items.filter(matches);
  const visible = sort === "size" ? [...filtered].sort((first, second) => second.size - first.size) : filtered;

  const counts: Record<AttachmentFilter, number> = { all: 0, image: 0, pdf: 0, file: 0, old: 0 };
  for (const item of items) {
    counts.all += 1;
    counts[item.kind] += 1;
    if (now - item.at >= OLD_AFTER_MS) counts.old += 1;
  }

  const askToDelete = useCallback((names: string[]) => {
    setPending(names);
    requestAnimationFrame(() => confirmRef.current?.querySelector<HTMLButtonElement>("[data-av-cancel]")?.focus());
  }, []);

  const stopSelecting = useCallback(() => {
    setSelecting(false);
    setSelected([]);
  }, []);

  const remove = async (names: string[]) => {
    const freed = sizeOf(names);
    const results = await Promise.allSettled(names.map((name) => deleteAttachment(name)));
    const failed = results.filter((result) => result.status === "rejected").length;
    setPending(null);
    stopSelecting();
    await queryClient.invalidateQueries({ queryKey: ATTACHMENTS_QUERY_KEY });
    notify(
      failed
        ? { kind: "error", title: "No pude borrar todos", body: `${names.length - failed} borrados, ${failed} con error.` }
        : { kind: "info", title: names.length === 1 ? "Adjunto borrado" : `${names.length} adjuntos borrados`, body: `Liberaste ${formatBytes(freed)}.` },
    );
  };

  const onSelectButton = () => {
    if (isSelecting && existingSelected.length) return askToDelete(existingSelected);
    setSelecting((current) => !current);
    setSelected([]);
  };

  const latest = useRef({ items, isSelecting, pending });
  latest.current = { items, isSelecting, pending };

  const pressCard = useCallback((name: string) => {
    const item = latest.current.items.find((candidate) => candidate.name === name);
    if (!item) return;
    if (latest.current.isSelecting) setSelected((current) => (current.includes(name) ? current.filter((entry) => entry !== name) : [...current, name]));
    else window.open(attachmentFileUrl(item), "_blank", "noopener");
  }, []);

  const runAction = useCallback((action: AttachmentAction, name: string) => {
    const item = latest.current.items.find((candidate) => candidate.name === name);
    if (!item) return;
    if (action === "open") window.open(attachmentFileUrl(item), "_blank", "noopener");
    else if (action === "delete") askToDelete([item.name]);
    else
      void navigator.clipboard.writeText(item.path).then(
        () => notify({ kind: "info", title: "Ruta copiada", body: escapeHtml(item.path) }),
        () => notify({ kind: "error", title: "No pude copiar", body: escapeHtml(item.path) }),
      );
  }, [askToDelete]);

  const retry = () => void queryClient.resetQueries({ queryKey: ATTACHMENTS_QUERY_KEY });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (latest.current.pending) setPending(null);
      else if (latest.current.isSelecting) stopSelecting();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [stopSelecting]);

  // Closed, the bar keeps its last question (hidden), like the legacy one.
  const lastQuestion = useRef<PendingQuestion | null>(null);
  if (pending?.length) lastQuestion.current = { names: pending, one: pending.length === 1 ? items.find((item) => item.name === pending[0]) : undefined, size: sizeOf(pending) };
  const question = lastQuestion.current;
  const selectLabel = isSelecting ? (existingSelected.length ? `Borrar ${existingSelected.length} · ${formatBytes(sizeOf(existingSelected))}` : "Listo") : "Seleccionar";

  const renderGrid = (list: Attachment[], key?: string) => (
    <div key={key} className="av-grid">
      {list.map((item) => (
        <AttachmentCard key={item.name} item={item} isSelecting={isSelecting} isSelected={existingSelected.includes(item.name)} onPress={pressCard} onAction={runAction} />
      ))}
    </div>
  );

  const renderBody = () => {
    if (isPending) {
      return (
        <div className="av-grid">
          {Array.from({ length: GHOST_CARDS }, (_, index) => (
            <div key={index} className="av-card is-ghost">
              <div className="av-preview" />
              <div className="av-meta">
                <p />
                <p />
              </div>
            </div>
          ))}
        </div>
      );
    }
    if (error) {
      return (
        <div className="av-empty">
          <EmptyArt />
          <p className="av-empty-title">No pude leer los adjuntos</p>
          <p className="av-empty-text">{loadErrorText(error)}</p>
          <button type="button" className="av-btn" data-av-retry="" onClick={retry}>
            Reintentar
          </button>
        </div>
      );
    }
    if (!visible.length) {
      return (
        <div className="av-empty">
          <EmptyArt />
          <p className="av-empty-title">{items.length ? "Nada coincide" : "Todavía no hay adjuntos"}</p>
          <p className="av-empty-text">{items.length ? "Prueba con otro nombre o con «Todos»." : "Lo que sueltes, pegues o adjuntes en el chat queda aquí, para revisarlo o borrarlo."}</p>
        </div>
      );
    }
    if (sort === "size") return renderGrid(visible);
    return groupByDay(visible).map((group) => [
      <div key={`day-${group.label}`} className="av-day">
        <span>{group.label}</span>
        <span>{`${group.items.length} · ${formatBytes(totalSize(group.items))}`}</span>
      </div>,
      renderGrid(group.items, `grid-${group.label}`),
    ]);
  };

  return (
    <section className="attachments-view" id="attachments-view">
      <header className="av-head">
        <div className="av-title">
          <h1>Adjuntos</h1>
          <span className="av-count" data-av-count="">{`${items.length} ${items.length === 1 ? "archivo" : "archivos"} · ${formatBytes(totalSize(items))}`}</span>
        </div>
        <label className="av-search">
          <SearchIcon />
          <input data-av-search="" placeholder="Buscar por nombre" autoComplete="off" spellCheck={false} value={searchText} onChange={(event) => setSearchText(event.target.value)} />
        </label>
        <div className="av-seg" role="group" aria-label="Orden">
          <button type="button" data-av-sort="recent" aria-pressed={sort === "recent"} onClick={() => setSort("recent")}>
            Recientes
          </button>
          <button type="button" data-av-sort="size" aria-pressed={sort === "size"} onClick={() => setSort("size")}>
            Más pesados
          </button>
        </div>
        <button type="button" className={isSelecting && existingSelected.length > 0 ? "av-btn is-danger" : "av-btn"} data-av-select="" onClick={onSelectButton}>
          {selectLabel}
        </button>
      </header>
      <div className="av-chips" data-av-chips="">
        {ATTACHMENT_FILTERS.map((entry) => (
          <button key={entry.id} type="button" className="av-chip" data-av-filter={entry.id} aria-pressed={entry.id === filter} onClick={() => setFilter(entry.id)}>
            {entry.label}
            <span>{counts[entry.id]}</span>
          </button>
        ))}
      </div>
      <div className="av-body" data-av-body="">
        {renderBody()}
      </div>
      <div className="av-confirm" data-av-confirm="" hidden={!pending?.length} ref={confirmRef}>
        {question ? (
          <>
            <p>
              {question.one ? (
                <>
                  ¿Borrar <b>{question.one.original}</b> ({formatBytes(question.one.size)})?
                </>
              ) : (
                <>
                  ¿Borrar <b>{question.names.length} adjuntos</b> ({formatBytes(question.size)})?
                </>
              )}{" "}
              Se borra del disco y de la base de datos, y no se puede deshacer.
            </p>
            <button type="button" className="av-btn" data-av-cancel="" onClick={() => setPending(null)}>
              Cancelar
            </button>
            <button type="button" className="av-btn is-danger" data-av-confirm-delete="" onClick={() => void remove(question.names)}>
              Borrar
            </button>
          </>
        ) : null}
      </div>
    </section>
  );
};
