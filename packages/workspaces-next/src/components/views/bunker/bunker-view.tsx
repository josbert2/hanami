import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import "@/styles/bunker.css";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import { composerConfigQuery, postMessage } from "@/components/composer/composer-queries";
import { fileQuery, folderQuery } from "@/components/side-panel/side-panel-queries";
import { renderMarkdown } from "@/components/thread/markdown/render-markdown";
import type { ThreadItem } from "@/components/thread/thread-types";
import { FRONTMATTER_PATTERN } from "@/components/views/knowledge/knowledge-constants";
import { useRunsStore } from "@/live/runs-store";
import { readStoredText } from "@/utils/read-stored-text";
import { BUNKER_DOCS, BUNKER_FOLDER, BUNKER_INTRO, BUNKER_OUTPUT, BUNKER_RUNS_KEY, BUNKER_STEP_KEY, BUNKER_STEPS } from "./bunker-constants";

interface BunkerRun {
  runId: string;
  sessionId: string | null;
  prompt: string;
  at: number;
}

type BunkerTab = "docs" | "try";

const readRuns = (): Record<string, BunkerRun> => {
  try {
    return JSON.parse(readStoredText(BUNKER_RUNS_KEY) ?? "{}") as Record<string, BunkerRun>;
  } catch {
    return {};
  }
};
const saveRuns = (runs: Record<string, BunkerRun>) => {
  try {
    localStorage.setItem(BUNKER_RUNS_KEY, JSON.stringify(runs));
  } catch {}
};

const STATE_LABEL: Record<string, string> = { working: "Trabajando", approval: "Pide permiso", finished: "Terminó", error: "Falló", stopped: "Detenido" };

// The docs are wrapped at 80 columns: lines of the same paragraph join back (outside code, lists, tables, headings).
const BLOCK_LINE = /^\s*([-*+>|#]|\d+[.)]\s|```)/;
const unwrap = (source: string) => {
  const out: string[] = [];
  let isCode = false;
  for (const line of source.split("\n")) {
    if (line.trimStart().startsWith("```")) isCode = !isCode;
    const previous = out.at(-1);
    const joins = !isCode && line.trim() && !BLOCK_LINE.test(line) && previous?.trim() && !/^\s*(#|\||```)/.test(previous) && !previous.trimStart().startsWith("```");
    if (joins) out[out.length - 1] = `${previous} ${line.trim()}`;
    else out.push(line);
  }
  return out.join("\n");
};

// Markdown read like documentation. renderMarkdown escapes the text before building its HTML, like the thread does.
const MarkdownDoc = ({ source }: { source: string }) => {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (ref.current) ref.current.innerHTML = renderMarkdown(unwrap(source));
  }, [source]);
  return <article ref={ref} className="bunker-doc" />;
};

// A Markdown file of the workspace, rendered as a document (frontmatter off).
const Doc = ({ workspaceId, path }: { workspaceId: string; path: string }) => {
  const file = useQuery(fileQuery(workspaceId, path));
  if (!file.data) return <p className="bunker-note">Cargando…</p>;
  if (file.data.binary || file.data.text === undefined) return <p className="bunker-note">Este archivo no es de texto.</p>;
  if (!/\.md$/i.test(path)) return <pre className="bunker-code">{file.data.text}</pre>;
  return <MarkdownDoc source={file.data.text.replace(FRONTMATTER_PATTERN, "")} />;
};

// What the skills wrote in replica/ (one level of folders), each file readable as a document.
const OutputFiles = ({ workspaceId, refreshKey }: { workspaceId: string; refreshKey: string }) => {
  const root = useQuery({ ...folderQuery(workspaceId, BUNKER_OUTPUT), queryKey: ["bunker", workspaceId, "output", refreshKey] });
  const folders = (root.data?.entries ?? []).filter((entry) => entry.type === "dir");
  const nested = useQuery({
    queryKey: ["bunker", workspaceId, "output-nested", refreshKey, folders.map((entry) => entry.name).join("|")],
    queryFn: () => Promise.all(folders.map((folder) => queryFolder(workspaceId, `${BUNKER_OUTPUT}/${folder.name}`))),
    enabled: folders.length > 0,
  });
  const files = [
    ...(root.data?.entries ?? []).filter((entry) => entry.type === "file").map((entry) => `${BUNKER_OUTPUT}/${entry.name}`),
    ...(nested.data ?? []).flat(),
  ];
  const [open, setOpen] = useState<string | null>(null);
  if (root.isError || !files.length) return <p className="bunker-note">Todavía no hay nada en replica/. Cada etapa deja ahí lo que escribe.</p>;
  return (
    <div className="bunker-files">
      <div className="bunker-file-list">
        {files.map((path) => (
          <button key={path} type="button" className="bunker-file" aria-pressed={open === path} onClick={() => setOpen(open === path ? null : path)}>
            {path.slice(BUNKER_OUTPUT.length + 1)}
          </button>
        ))}
      </div>
      {open ? <Doc workspaceId={workspaceId} path={open} /> : null}
    </div>
  );
};

const queryFolder = async (workspaceId: string, path: string) => {
  const listing = await apiRequest<{ entries: { name: string; type: "dir" | "file" }[] }>(`/workspaces/${workspaceId}/files?path=${encodeURIComponent(path)}`).catch(() => ({ entries: [] }));
  return listing.entries.filter((entry) => entry.type === "file").map((entry) => `${path}/${entry.name}`);
};

// The answer of a run: the session's last assistant message, rendered like the docs.
const RunAnswer = ({ workspaceId, sessionId, state }: { workspaceId: string; sessionId: string; state: string }) => {
  const items = useQuery({
    queryKey: ["bunker", workspaceId, sessionId, "answer", state],
    queryFn: ({ signal }) => apiRequest<ThreadItem[]>(`/workspaces/${workspaceId}/sessions/${sessionId}`, { signal }),
  });
  const answer = [...(items.data ?? [])].reverse().find((item) => item.kind === "text" && item.role === "assistant");
  const text = answer && answer.kind === "text" ? answer.text : "";
  if (!text) return <p className="bunker-note">{state === "working" ? "Escribiendo…" : "Sin respuesta todavía."}</p>;
  return <MarkdownDoc source={text} />;
};

// Bunker: the Replica skills' docs on the left, and a place to try each one (/replica-… plus what you write) in the
// Bunker workspace, with its answer and the files it left shown as documents.
export const BunkerView = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const workspaces = useQuery(workspacesQuery).data;
  const bunker = workspaces?.find((workspace) => workspace.path.endsWith(BUNKER_FOLDER));
  const [stepId, setStepId] = useState(() => readStoredText(BUNKER_STEP_KEY) ?? BUNKER_INTRO.id);
  const [tab, setTab] = useState<BunkerTab>("docs");
  const [runs, setRuns] = useState(readRuns);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [isSending, setSending] = useState(false);
  const [error, setError] = useState("");
  const step = BUNKER_STEPS.find((candidate) => candidate.id === stepId);
  const run = step ? runs[step.id] : undefined;
  const live = useRunsStore((state) => (run ? (state.runs[run.runId] ?? state.finishedRuns[run.runId]) : undefined));
  const sessionId = live?.sessionId ?? run?.sessionId ?? null;
  const runState = live?.state ?? (run ? "finished" : "");
  const draft = step ? (drafts[step.id] ?? "") : "";

  const pick = (id: string) => {
    setStepId(id);
    setError("");
    try {
      localStorage.setItem(BUNKER_STEP_KEY, id);
    } catch {}
    if (id === BUNKER_INTRO.id) setTab("docs");
  };

  const send = async () => {
    if (!bunker || !step || isSending) return;
    setSending(true);
    setError("");
    const prompt = `/${step.id} ${draft.trim() || step.example}`.trim();
    try {
      const config = await queryClient.fetchQuery(composerConfigQuery);
      const sent = await postMessage(bunker.id, { text: prompt, images: [], sessionId: null, model: config.models[0]?.id ?? "", effort: config.efforts[0] ?? "", access: config.access[0]?.id ?? "" });
      const next = { ...runs, [step.id]: { runId: sent.runId, sessionId: sent.sessionId, prompt, at: Date.now() } };
      saveRuns(next);
      setRuns(next);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setSending(false);
    }
  };

  const docPath = step ? `${BUNKER_DOCS}/${step.id}/SKILL.md` : `${BUNKER_DOCS}/README.md`;
  const outputKey = useMemo(() => `${run?.runId ?? ""}:${runState}`, [run?.runId, runState]);

  return (
    <section className="copy-view bunker" id="bunker-view">
      <header className="cv-head">
        <div className="cv-title">
          <h1>Bunker</h1>
          <span className="cv-status" data-tone={bunker ? "ok" : "wait"}>
            <i />
            {bunker ? "~/bunker · Replica" : "Falta el workspace ~/bunker"}
          </span>
        </div>
      </header>
      <div className="bunker-body">
        <nav className="bunker-nav" aria-label="Etapas de Replica">
          <button type="button" className="bunker-step" aria-current={stepId === BUNKER_INTRO.id} onClick={() => pick(BUNKER_INTRO.id)}>
            <span className="bunker-step-num">·</span>
            <span className="bunker-step-text">
              <b>{BUNKER_INTRO.title}</b>
              <small>{BUNKER_INTRO.summary}</small>
            </span>
          </button>
          {BUNKER_STEPS.map((candidate, index) => (
            <button key={candidate.id} type="button" className="bunker-step" aria-current={stepId === candidate.id} onClick={() => pick(candidate.id)}>
              <span className="bunker-step-num">{index + 1}</span>
              <span className="bunker-step-text">
                <b>{candidate.title}</b>
                <small>/{candidate.id}</small>
              </span>
              {runs[candidate.id] ? <i className="bunker-step-dot" aria-label="Ya lo probaste" /> : null}
            </button>
          ))}
        </nav>

        <div className="bunker-main">
          {step ? (
            <div className="bunker-head">
              <div>
                <h2>{step.title}</h2>
                <p>{step.summary}</p>
              </div>
              <div className="bunker-tabs" role="tablist">
                <button type="button" role="tab" aria-selected={tab === "docs"} onClick={() => setTab("docs")}>
                  Documentación
                </button>
                <button type="button" role="tab" aria-selected={tab === "try"} onClick={() => setTab("try")}>
                  Probar
                </button>
              </div>
            </div>
          ) : null}

          {!bunker ? (
            <p className="bunker-note">Crea un workspace con la carpeta ~/bunker (con las docs en ~/bunker/docs) para usar Bunker.</p>
          ) : !step ? (
            <>
              <section className="bunker-start">
                <b>Empieza aquí</b>
                <ol>
                  <li>
                    Abre <strong>Recon</strong> y en <strong>Probar</strong> escribe la URL de la app que quieres estudiar.
                  </li>
                  <li>Si dice «Pide permiso», toca «Abrir la sesión» y apruébalo: así guarda sus archivos.</li>
                  <li>Cuando termine, lee la respuesta y los archivos de replica/ aquí mismo. Luego sigue con Arquitectura, y así en orden.</li>
                </ol>
                <p>
                  También sirve escribir el comando en cualquier sesión del workspace Bunker, por ejemplo <code>/replica-recon https://cal.com</code>.
                </p>
                <button
                  type="button"
                  className="bunker-run"
                  onClick={() => {
                    pick("replica-recon");
                    setTab("try");
                  }}
                >
                  Probar Recon
                </button>
              </section>
              <Doc workspaceId={bunker.id} path={docPath} />
            </>
          ) : tab === "docs" ? (
            <Doc workspaceId={bunker.id} path={docPath} />
          ) : (
            <div className="bunker-try">
              <form
                className="bunker-prompt"
                onSubmit={(event) => {
                  event.preventDefault();
                  void send();
                }}
              >
                <span className="bunker-command">/{step.id}</span>
                <textarea
                  value={draft}
                  rows={3}
                  placeholder={step.example}
                  aria-label={`Qué le pides a /${step.id}`}
                  onChange={(event) => setDrafts({ ...drafts, [step.id]: event.currentTarget.value })}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                      event.preventDefault();
                      void send();
                    }
                  }}
                />
                <div className="bunker-prompt-foot">
                  <small>Corre en el workspace Bunker; lo que escriba queda en ~/bunker/replica. Vacío usa el ejemplo.</small>
                  <button type="submit" className="bunker-run" disabled={isSending || runState === "working"}>
                    {isSending ? "Enviando…" : "Correr"}
                  </button>
                </div>
                {error ? <p className="bunker-error">{error}</p> : null}
              </form>

              {run ? (
                <section className="bunker-result">
                  <div className="bunker-result-head">
                    <span className="bunker-state" data-state={runState}>
                      <i />
                      {STATE_LABEL[runState] ?? "Terminó"}
                    </span>
                    <code>{run.prompt}</code>
                    {sessionId ? (
                      <button type="button" className="cv-btn" onClick={() => void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: bunker.id, sessionId } })}>
                        Abrir la sesión
                      </button>
                    ) : null}
                  </div>
                  {runState === "approval" ? <p className="bunker-note">Quiere escribir archivos o correr algo: abre la sesión para aprobarlo.</p> : null}
                  {sessionId ? <RunAnswer workspaceId={bunker.id} sessionId={sessionId} state={runState} /> : null}
                </section>
              ) : null}

              <section className="bunker-result">
                <div className="bunker-result-head">
                  <b>Archivos en replica/</b>
                </div>
                <OutputFiles workspaceId={bunker.id} refreshKey={outputKey} />
              </section>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
