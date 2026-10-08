import { useState } from "react";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/views/agents/utils/escape-html";
import { relativeTime } from "@/utils/relative-time";
import { frameUrl, restoreStudioVersion, saveStudioVersion } from "./studio-queries";
import { useStudioStore, useViewing } from "./studio-store";
import type { Studio } from "./studio-types";

const THUMB_WIDTH_PX = 56;

interface VersionRow {
  version: number | null;
  title: string;
  /** What produced it: the round's ask, a restore, or the start. */
  cause: string;
  when: number | null;
}

// Every round of the estudio, newest first: the current frames, then each saved version with what produced it.
// Picking one shows it on the canvas; from there it can be compared with the current one or brought back.
const buildRows = (studio: Studio): VersionRow[] => {
  const rounds = [...studio.rounds].sort((first, second) => first.version - second.version);
  const causeOf = (version: number) => (version === 1 ? "Original" : rounds.find((round) => round.version === version - 1)?.note || `Ronda ${version - 1}`);
  const last = rounds.at(-1);
  const versions = [...studio.versions].sort((first, second) => second - first);
  return [
    { version: null, title: "Actual", cause: versions.length ? last?.note || "Última ronda" : "Original", when: Math.max(0, ...studio.frames.map((frame) => frame.updatedAt ?? 0)) || null },
    ...versions.map((version) => ({ version, title: `Versión ${version}`, cause: causeOf(version), when: rounds.find((round) => round.version === version)?.savedAt ?? (version === 1 ? studio.createdAt : null) })),
  ];
};

export const StudioVersions = ({ workspaceId, studio, onChanged, isWorking }: { workspaceId: string; studio: Studio; onChanged: () => void; isWorking: boolean }) => {
  const viewing = useViewing(studio.id);
  const view = useStudioStore((state) => state.view);
  const [isBusy, setIsBusy] = useState(false);
  const rows = buildRows(studio);
  const firstFrame = studio.frames.find((frame) => frame.ready) ?? studio.frames[0];

  const run = async (action: () => Promise<unknown>, failure: string) => {
    setIsBusy(true);
    try {
      await action();
      onChanged();
    } catch (error) {
      notify({ kind: "error", title: failure, body: error instanceof Error ? escapeHtml(error.message) : "" });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section className="sx-card sx-versions" aria-label="Versiones">
      <header className="sx-card-head">
        <span className="sx-card-title">Versiones</span>
        <span className="sx-card-count">{rows.length}</span>
        <span className="sx-spacer" />
        <button type="button" className="sx-link" disabled={isBusy || isWorking || !firstFrame?.ready} onClick={() => void run(() => saveStudioVersion(workspaceId, studio.id), "No se pudo guardar la versión")} title="Guarda cómo está ahora, para volver después">
          Guardar versión
        </button>
      </header>
      <ol className="sx-version-list">
        {rows.map((row) => {
          const isSelected = viewing.version === row.version;
          return (
            <li key={row.version ?? "actual"}>
              <button type="button" className="sx-version" aria-current={isSelected || undefined} onClick={() => view(studio.id, { version: row.version, isComparing: false })}>
                <span className="sx-version-thumb" aria-hidden="true">
                  {firstFrame?.ready && (
                    <iframe
                      src={frameUrl(studio.id, firstFrame.file, row.version, row.version ? null : firstFrame.updatedAt)}
                      loading="lazy"
                      tabIndex={-1}
                      title=""
                      style={{ width: firstFrame.width, height: firstFrame.width * 0.75, transform: `scale(${THUMB_WIDTH_PX / firstFrame.width})` }}
                    />
                  )}
                </span>
                <span className="sx-version-text">
                  <span className="sx-version-title">
                    {row.title}
                    {row.when ? <span className="sx-version-when">{relativeTime(row.when)}</span> : null}
                  </span>
                  <span className="sx-version-cause">{row.cause}</span>
                </span>
              </button>
              {isSelected && row.version !== null && (
                <div className="sx-version-actions">
                  <button type="button" className="sx-button is-quiet" aria-pressed={viewing.isComparing} onClick={() => view(studio.id, { version: row.version, isComparing: !viewing.isComparing })}>
                    {viewing.isComparing ? "Dejar de comparar" : "Comparar con la actual"}
                  </button>
                  <button
                    type="button"
                    className="sx-button is-quiet"
                    disabled={isBusy || isWorking}
                    onClick={() =>
                      void run(async () => {
                        await restoreStudioVersion(workspaceId, studio.id, row.version ?? 0);
                        view(studio.id, { version: null, isComparing: false });
                      }, "No se pudo restaurar")
                    }
                    title="La actual se guarda antes como otra versión"
                  >
                    Restaurar esta
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {rows.length === 1 && <p className="sx-hint">Cada cambio que pidas en el chat guarda antes la versión anterior aquí.</p>}
    </section>
  );
};
