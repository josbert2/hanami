import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Fragment, memo, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import { useComposerStore } from "@/components/composer/composer-store";
import { REFERENCE_GHOST_CARDS, REFERENCE_PLATFORMS } from "./side-panel-constants";
import type { PanelWorkspace, Reference, ReferencesResponse } from "./side-panel-types";
import { errorMessage } from "./utils/error-message";
import { sendJson } from "./utils/send-json";

interface ReferencesSurfaceProps {
  workspace: PanelWorkspace | undefined;
  usedReferenceIds: number[];
  onUseReference?: (reference: Reference) => void;
}

interface ReferenceCardProps {
  reference: Reference;
  isPinned: boolean;
  isUsed: boolean;
  onUse: (reference: Reference) => void;
  onTogglePin: (reference: Reference) => void;
}

type SearchKind = "search" | "suggest";
const NO_REFERENCES: Reference[] = [];

const ReferenceCard = memo(
  ({ reference, isPinned, isUsed, onUse, onTogglePin }: ReferenceCardProps) => (
    <article className="reference-card" data-reference={reference.id}>
      <a
        className={`reference-thumb is-${reference.platform}`}
        href={reference.imageUrl}
        target="_blank"
        rel="noopener"
        title="Abrir la pantalla"
      >
        <img src={reference.thumbUrl} alt="" loading="lazy" />
      </a>
      <div className="reference-meta">
        <b>{reference.app}</b>
        <span>{reference.title}</span>
      </div>
      <div className="reference-actions">
        <button
          type="button"
          className={`gh-fix${isUsed ? " is-quiet" : ""}`}
          data-reference-use=""
          disabled={isUsed}
          onClick={() => onUse(reference)}
        >
          {isUsed ? "En el mensaje" : "Usar"}
        </button>
        <button
          type="button"
          className="reference-pin"
          data-reference-pin=""
          aria-pressed={isPinned}
          aria-label={isPinned ? "Desfijar" : "Fijar en el workspace"}
          title={isPinned ? "Desfijar" : "Fijar en este workspace"}
          onClick={() => onTogglePin(reference)}
        >
          <svg viewBox="0 0 24 24" width="14" height="14">
            <path d="M12 17v5M9 3h6l-1 6 4 4H6l4-4z"></path>
          </svg>
        </button>
      </div>
    </article>
  ),
);

// Referencias: screens from the user's library (mobbin-pro) to search, pin to the workspace and send along.
// "Sugerir" reads what's in the composer and lets Claude pick the searches.
export const ReferencesSurface = ({
  workspace,
  usedReferenceIds,
  onUseReference,
}: ReferencesSurfaceProps) => {
  const queryClient = useQueryClient();
  const composerText = useComposerStore((state) => state.text);
  const queryRef = useRef<HTMLInputElement>(null);
  const [platform, setPlatform] = useState("");
  const [results, setResults] = useState<Reference[]>([]);
  const [queries, setQueries] = useState<string[]>([]);
  const [busy, setBusy] = useState<SearchKind | "">("");
  const [error, setError] = useState("");
  const pinned = workspace?.references ?? NO_REFERENCES;

  const pin = useMutation({
    mutationFn: (references: Reference[]) =>
      sendJson(`/workspaces/${workspace?.id}`, "PATCH", { references }),
    onMutate: (references) => {
      const withReferences = (candidate: PanelWorkspace): PanelWorkspace =>
        candidate.id === workspace?.id ? { ...candidate, references } : candidate;
      queryClient.setQueryData(workspacesQuery.queryKey, (current) => current?.map(withReferences));
    },
  });

  const runSearch = async (kind: SearchKind, text: string, searchPlatform: string) => {
    setBusy(kind);
    setError("");
    try {
      if (kind === "suggest") {
        const result = await sendJson<ReferencesResponse>("/references/suggest", "POST", {
          text: composerText,
        });
        setResults(result.references);
        setQueries(result.queries ?? []);
      } else {
        const params = new URLSearchParams({
          q: text,
          ...(searchPlatform ? { platform: searchPlatform } : {}),
        });
        const result = await apiRequest<ReferencesResponse>(`/references?${params}`);
        setResults(result.references);
        setQueries([text]);
      }
    } catch (failure) {
      setError(errorMessage(failure));
    }
    setBusy("");
  };
  const handleUseReference = (reference: Reference) => onUseReference?.(reference);
  const togglePin = (reference: Reference) => {
    if (!workspace) return;
    const isPinned = pinned.some((candidate) => candidate.id === reference.id);
    pin.mutate(
      isPinned
        ? pinned.filter((candidate) => candidate.id !== reference.id)
        : [reference, ...pinned],
    );
  };
  const card = (reference: Reference) => (
    <ReferenceCard
      key={reference.id}
      reference={reference}
      isPinned={pinned.some((candidate) => candidate.id === reference.id)}
      isUsed={usedReferenceIds.includes(reference.id)}
      onUse={handleUseReference}
      onTogglePin={togglePin}
    />
  );
  const resultsBody = busy ? (
    <div className="reference-grid">
      {Array.from({ length: REFERENCE_GHOST_CARDS }, (_, index) => (
        <div className="reference-card is-ghost" key={index}>
          <div className="reference-thumb"></div>
          <div className="reference-meta">
            <i></i>
            <i></i>
          </div>
        </div>
      ))}
    </div>
  ) : error ? (
    <p className="gh-none is-error">{error}</p>
  ) : results.length ? (
    <div className="reference-grid">{results.map(card)}</div>
  ) : (
    <p className="gh-none">
      {queries.length
        ? "No encontré pantallas para eso. Prueba con otras palabras en inglés."
        : "Busca pantallas reales (checkout, empty state, settings…) o pide sugerencias a partir de lo que escribes en el composer."}
    </p>
  );

  return (
    <div className="surface-references" id="surface-references">
      <form
        className="mockup-new"
        data-reference-search=""
        onSubmit={(event) => {
          event.preventDefault();
          const text = queryRef.current?.value.trim() ?? "";
          if (text) void runSearch("search", text, platform);
        }}
      >
        <input
          type="search"
          placeholder="Buscar pantallas: checkout, onboarding, invoice list…"
          defaultValue=""
          data-reference-query=""
          ref={queryRef}
        />
        <button type="submit" className="gh-fix">
          Buscar
        </button>
      </form>
      <div className="reference-bar">
        <div className="mockup-scope" role="tablist">
          {REFERENCE_PLATFORMS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              data-reference-platform={value}
              aria-selected={platform === value}
              onClick={() => {
                setPlatform(value);
                const text = queryRef.current?.value.trim() ?? "";
                if (text) void runSearch("search", text, value);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="gh-fix is-quiet reference-suggest"
          data-reference-suggest=""
          disabled={Boolean(busy)}
          onClick={() => {
            if (!composerText.trim())
              return setError(
                "Escribe primero en el composer qué quieres diseñar y te sugiero pantallas para eso.",
              );
            void runSearch("suggest", "", platform);
          }}
        >
          <svg viewBox="0 0 24 24" width="13" height="13">
            <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"></path>
          </svg>
          {busy === "suggest" ? "Buscando…" : "Sugerir desde el composer"}
        </button>
      </div>
      {queries.length && !busy ? (
        <p className="gh-meta reference-queries">
          Busqué:{" "}
          {queries.map((text, index) => (
            <Fragment key={text}>
              {index ? " " : ""}
              <code>{text}</code>
            </Fragment>
          ))}
        </p>
      ) : null}
      {pinned.length ? (
        <section className="mockup-group">
          <h3 className="mockup-group-head">
            <span>Fijadas en este workspace</span>
            <b>{pinned.length}</b>
          </h3>
          <div className="reference-grid">{pinned.map(card)}</div>
        </section>
      ) : null}
      <section className="mockup-group">
        {pinned.length ? (
          <h3 className="mockup-group-head">
            <span>Resultados</span>
            {results.length ? <b>{results.length}</b> : null}
          </h3>
        ) : null}
        {resultsBody}
      </section>
    </div>
  );
};
