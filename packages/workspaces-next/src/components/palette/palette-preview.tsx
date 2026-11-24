import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { Workspace } from "@/api/types";
import type { TextItem, ThreadItem } from "@/components/thread/thread-types";
import { useFavicon } from "@/hooks/use-favicon";
import { relativeTime } from "@/utils/relative-time";
import { PaletteIcon } from "./palette-icons";
import type { PaletteOptionRow, PaletteSession } from "./palette-types";

// Vista previa de la paleta (mockup manual-20261123-1002-paleta-premium): lo que hay dentro de la fila elegida, para
// decidir sin abrirla. Solo lee; abrir y filtrar siguen siendo de la paleta.

const PREVIEW_TURNS = 3;
const PREVIEW_MESSAGES = 4;

const isText = (item: ThreadItem): item is TextItem => item.kind === "text" && Boolean((item as TextItem).text?.trim());

// The last few messages of a session, apart from the thread's own cache so opening the palette doesn't touch it.
const usePreviewMessages = (workspaceId?: string, sessionId?: string) =>
  useQuery({
    queryKey: ["palette", "preview", workspaceId, sessionId],
    queryFn: ({ signal }) => apiRequest<ThreadItem[]>(`/workspaces/${workspaceId}/sessions/${sessionId}?limit=${PREVIEW_TURNS}`, { signal }).then((items) => items.filter(isText).slice(-PREVIEW_MESSAGES)),
    enabled: Boolean(workspaceId && sessionId),
    staleTime: 30_000,
  });

// The project's box: its real icon, else its initial over its color.
export const WorkspaceTile = ({ workspace, className = "palette-ic" }: { workspace?: Workspace; className?: string }) => {
  const favicon = useFavicon(workspace?.id ?? "");
  return (
    <span className={`${className} is-tile`} aria-hidden="true" style={{ "--c": workspace?.color ?? "#3a3b42" } as React.CSSProperties}>
      {favicon ? <img src={favicon} alt="" /> : <b className="palette-mono">{(workspace?.name ?? "?").slice(0, 1).toUpperCase()}</b>}
    </span>
  );
};

const BranchIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="6" cy="5" r="2" />
    <circle cx="6" cy="19" r="2" />
    <circle cx="18" cy="7" r="2" />
    <path d="M6 7v10M18 9c0 5-8 3-12 8" />
  </svg>
);

const ClaudeMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
  </svg>
);

// Plain text for the preview: the markdown marks (bold, code, headings) would show as symbols.
const plain = (text: string) => text.replace(/\*\*|__|`+/g, "").replace(/^#+\s*/gm, "").trim();
const clip = (text: string, max: number) => {
  const flat = plain(text);
  return flat.length > max ? `${flat.slice(0, max).trimEnd()}…` : flat;
};

const Thread = ({ row }: { row: PaletteOptionRow }) => {
  const messages = usePreviewMessages(row.workspaceId, row.sessionId);
  if (messages.isLoading) return <p className="palette-pv-note">Cargando la conversación…</p>;
  if (!messages.data?.length) return <p className="palette-pv-note">Sin mensajes todavía.</p>;
  return (
    <>
      {messages.data.map((message, index) => {
        const isOld = index < messages.data.length - 2;
        return message.role === "user" ? (
          <div key={message.id} className={isOld ? "palette-pv-you is-old" : "palette-pv-you"}>
            {clip(message.text, 280)}
          </div>
        ) : (
          <div key={message.id} className={isOld ? "palette-pv-agent is-old" : "palette-pv-agent"}>
            <ClaudeMark />
            <p>{clip(message.text, 360)}</p>
          </div>
        );
      })}
    </>
  );
};

export const PalettePreview = ({ row, workspaces, sessions }: { row?: PaletteOptionRow; workspaces: Workspace[]; sessions: PaletteSession[] }) => {
  if (!row) return <div className="palette-pv is-empty" />;
  const workspace = workspaces.find((candidate) => candidate.id === row.workspaceId);
  const session = row.sessionId ? sessions.find((candidate) => candidate.sessionId === row.sessionId) : undefined;
  const isMatch = Boolean(row.messageId);

  if (!workspace) {
    return (
      <div className="palette-pv palette-pv-swap" key={row.key}>
        <span className="palette-pv-big">
          <PaletteIcon name={row.icon} />
        </span>
        <h2 className="palette-pv-title">{row.label}</h2>
        {row.hint || row.sub ? <p className="palette-pv-desc">{row.hint ?? row.sub}</p> : null}
      </div>
    );
  }

  const recent = row.sessionId ? [] : sessions.filter((candidate) => candidate.workspaceId === workspace.id).slice(0, 5);
  return (
    <div className="palette-pv palette-pv-swap" key={row.key}>
      <div className="palette-pv-head">
        <WorkspaceTile workspace={workspace} className="palette-pv-tile" />
        <div className="palette-pv-ws">
          <b>{workspace.name}</b>
          <span className="palette-pv-path">{workspace.displayPath ?? workspace.path}</span>
        </div>
        {session?.gitBranch ? (
          <span className="palette-pv-branch">
            <BranchIcon />
            {session.gitBranch}
          </span>
        ) : null}
      </div>
      <h2 className="palette-pv-title">{session ? session.title || "Sesión sin título" : row.label}</h2>
      <div className="palette-pv-facts">
        {row.at ? <span>{isMatch ? `Dicho ${relativeTime(row.at)}` : `Última actividad ${relativeTime(row.at)}`}</span> : null}
        {!row.sessionId && workspace.sessionCount ? <span>{workspace.sessionCount === 1 ? "1 sesión" : `${workspace.sessionCount} sesiones`}</span> : null}
      </div>
      {isMatch ? (
        <div className="palette-pv-quote">
          <small>{row.icon === "you" ? "Tú escribiste" : "Claude respondió"}</small>
          {row.label}
        </div>
      ) : null}
      {row.sessionId && !isMatch ? (
        <div className="palette-pv-thread">
          <Thread row={row} />
        </div>
      ) : null}
      {recent.length ? (
        <div className="palette-pv-sessions">
          {recent.map((candidate) => (
            <div key={candidate.sessionId}>
              <span>{candidate.title || "Sesión sin título"}</span>
              <span>{relativeTime(candidate.lastModified)}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};
