import { useMutation, useQuery } from "@tanstack/react-query";
import { notify } from "@/components/notify/notify";
import { queryClient } from "@/query-client";
import { agentsRequest } from "../agents-api";
import { AUTHOR_LABELS } from "../agents-constants";
import { mergeAgent, versionsKey, versionsQuery } from "../agents-queries";
import { useAgentsStore } from "../agents-store";
import type { Agent } from "../agents-types";
import { dateLabel } from "../utils/date-label";
import { lcsOps } from "../utils/lcs-ops";
import { plural } from "../utils/plural";
import { sentences } from "../utils/sentences";

const SentenceDiff = ({ before, after }: { before: string; after: string }) => {
  const changes = lcsOps(sentences(before), sentences(after)).filter((op) => op.kind !== "same");
  if (!changes.length)
    return (
      <div className="adoc-diff">
        <div className="is-same">Sin cambios en el texto.</div>
      </div>
    );
  return (
    <div className="adoc-diff">
      {changes.map((op, index) =>
        op.kind === "ins" ? (
          <div className="is-add" key={index}>
            + {op.text}
          </div>
        ) : (
          <div className="is-rm" key={index}>
            - <span>{op.text}</span>
          </div>
        ),
      )}
    </div>
  );
};

export const DocHistory = ({ agent }: { agent: Agent }) => {
  const versions = useQuery(versionsQuery(agent.id)).data ?? [];
  const openDiffs = useAgentsStore((state) => state.openDiffs);
  const toggleDiff = useAgentsStore((state) => state.toggleDiff);
  const restore = useMutation({
    mutationFn: (versionId: string) =>
      agentsRequest<Agent>(`/agents/${agent.id}/versions/${versionId}/restore`, { method: "POST" }),
    onSuccess: async (saved) => {
      mergeAgent(agent.id, saved);
      await queryClient.invalidateQueries({ queryKey: versionsKey(agent.id) });
      notify({
        kind: "info",
        title: "Versión restaurada",
        body: "Quedó como una versión nueva en el historial.",
      });
    },
    onError: (error) =>
      notify({ kind: "error", title: "No se pudo restaurar", body: error.message }),
  });
  const newestFirst = [...versions].reverse();

  return (
    <section className="adoc-section" aria-labelledby="adoc-h-hist">
      <div className="adoc-section-head">
        <h2 id="adoc-h-hist">Historial de cambios</h2>
        <span className="adoc-meta">
          {plural(Math.max(1, versions.length), "versión", "versiones")}
        </span>
      </div>
      {newestFirst.length ? (
        newestFirst.map((version, index) => {
          const isCurrent = index === 0;
          const previous = versions[versions.indexOf(version) - 1];
          const isDiffOpen = openDiffs.includes(version.id);
          const title = isCurrent
            ? "Versión actual"
            : version.note || "Cambio en las instrucciones";
          return (
            <div className="adoc-ver" key={version.id}>
              <span className={isCurrent ? "adoc-ver-tag is-current" : "adoc-ver-tag"}>
                v{version.n}
              </span>
              <div>
                <b>{title}</b>
                <small>
                  {AUTHOR_LABELS[version.author ?? ""] ?? "Tú"} · {dateLabel(version.at)}
                  {isCurrent && version.note ? ` · ${version.note.toLowerCase()}` : ""}
                </small>
                {previous && (isCurrent || isDiffOpen) ? (
                  <SentenceDiff before={previous.prompt} after={version.prompt} />
                ) : null}
              </div>
              <span className="adoc-ver-acts">
                {!isCurrent && previous ? (
                  <button
                    type="button"
                    className="gh-fix is-quiet"
                    data-version-diff={version.id}
                    onClick={() => toggleDiff(version.id)}
                  >
                    {isDiffOpen ? "Ocultar cambios" : "Ver cambios"}
                  </button>
                ) : null}
                {isCurrent ? null : (
                  <button
                    type="button"
                    className="gh-fix is-quiet"
                    data-version-restore={version.id}
                    onClick={() => restore.mutate(version.id)}
                  >
                    Restaurar
                  </button>
                )}
              </span>
            </div>
          );
        })
      ) : (
        <div className="adoc-ver">
          <span className="adoc-ver-tag is-current">v1</span>
          <div>
            <b>Versión actual</b>
            <small>
              {agent.builtin ? "De fábrica" : "Creado por ti"} · aún no hay cambios guardados
            </small>
          </div>
          <span />
        </div>
      )}
    </section>
  );
};
