import { useRef } from "react";
import { MENTOR_ID } from "../agents-constants";
import { useAgentsStore } from "../agents-store";
import type { Agent, AgentComment, DocSide as DocSideTab } from "../agents-types";
import { MentorSettings } from "../mentor/mentor-settings";
import { dateLabel } from "../utils/date-label";
import { pendingOf } from "../utils/pending-of";
import { plural } from "../utils/plural";
import { whenLabel } from "../utils/when-label";
import { DocIcon } from "./doc-icon";
import { SuggestionCard } from "./suggestion-card";
import { TrackChanges } from "./track-changes";
import { useCommentActions } from "./use-comment-actions";
import { useDocData } from "./use-doc-data";
import { useSelectAgent } from "./use-select-agent";

const CommentRow = ({
  comment,
  isMentorPage,
  agentName,
}: {
  comment: AgentComment;
  isMentorPage: boolean;
  agentName: string;
}) => {
  const commentAction = useCommentActions();
  const selectAgent = useSelectAgent();
  return (
    <div className="adoc-comment">
      <div className="adoc-who">
        {comment.author === "mentor" ? (
          <>
            <span className="adoc-mentor-av is-sm">
              <DocIcon name="magic" />
            </span>
            <b>Mentor</b>
          </>
        ) : (
          <>
            <span className="adoc-me">
              <DocIcon name="person" extra="sm" />
            </span>
            <b>Tú</b>
          </>
        )}
        {isMentorPage ? (
          <button
            type="button"
            className="adoc-link is-dim"
            data-doc-select={comment.agentId}
            onClick={() => selectAgent(comment.agentId)}
          >
            {agentName}
          </button>
        ) : null}
        <small>{whenLabel(comment.at)}</small>
      </div>
      {comment.anchor ? <p className="adoc-anchor">{comment.anchor}</p> : null}
      <p>{comment.text}</p>
      {comment.proposal ? (
        <div className="adoc-suggest-text is-small">
          <TrackChanges before={comment.proposal.before} after={comment.proposal.after} />
        </div>
      ) : null}
      <div className="adoc-comment-acts">
        {comment.author === "mentor" && comment.proposal ? (
          <>
            <button
              type="button"
              className="gh-fix is-quiet"
              data-comment-propose={comment.id}
              onClick={() => void commentAction({ kind: "propose", commentId: comment.id })}
            >
              Proponerlo ya
            </button>
            <button
              type="button"
              className="gh-fix is-quiet"
              data-comment-ignore={comment.id}
              onClick={() => void commentAction({ kind: "ignore", commentId: comment.id })}
            >
              Ignorar
            </button>
          </>
        ) : (
          <button
            type="button"
            className="gh-fix is-quiet"
            data-comment-resolve={comment.id}
            onClick={() => void commentAction({ kind: "resolve", commentId: comment.id })}
          >
            Resolver
          </button>
        )}
      </div>
    </div>
  );
};

export const DocSide = ({ agent }: { agent: Agent | undefined }) => {
  const { suggestions, comments, mentor, agentById } = useDocData();
  const storedSide = useAgentsStore((state) => state.side);
  const setSide = useAgentsStore((state) => state.setSide);
  const isRejectedOpen = useAgentsStore((state) => state.isRejectedOpen);
  const commentAction = useCommentActions();
  const newCommentRef = useRef<HTMLTextAreaElement>(null);
  const isMentorPage = !agent;
  const side: DocSideTab = isMentorPage && storedSide === MENTOR_ID ? "suggestions" : storedSide;
  const pending = pendingOf(suggestions, agent?.id);
  const openComments = comments.filter(
    (comment) =>
      !comment.resolved &&
      (isMentorPage ? comment.author === "mentor" : comment.agentId === agent?.id),
  );
  const tabs: { value: DocSideTab; label: string; count: number }[] = [
    { value: "suggestions", label: "Sugerencias", count: pending.length },
    { value: "comments", label: "Comentarios", count: openComments.length },
    ...(isMentorPage ? [] : [{ value: "mentor" as const, label: "Mentor", count: 0 }]),
  ];
  const rejected = suggestions.filter(
    (suggestion) =>
      suggestion.status === "rejected" && (isMentorPage || suggestion.agentId === agent?.id),
  );

  const addComment = async () => {
    const input = newCommentRef.current;
    const text = input?.value.trim();
    if (!text || !agent || !input) return;
    if (!(await commentAction({ kind: "add", agentId: agent.id, text }))) return;
    input.value = "";
    input.blur();
  };

  const body = () => {
    if (side === "suggestions")
      return (
        <>
          {pending.length ? (
            pending.map((suggestion, index) => (
              <SuggestionCard
                key={suggestion.id}
                suggestion={suggestion}
                index={index + 1}
                total={pending.length}
                agentName={
                  isMentorPage
                    ? (agentById(suggestion.agentId)?.name ?? suggestion.agentId)
                    : undefined
                }
              />
            ))
          ) : (
            <div className="adoc-panel adoc-pad">
              <b>Sin sugerencias</b>
              <p className="adoc-note">
                {mentor?.config.enabled
                  ? "Cuando el Mentor vea una corrección repetida en dos sesiones, aparece aquí."
                  : "El Mentor está apagado. Préndelo en la pestaña Mentor para que revise tus sesiones."}
              </p>
            </div>
          )}
          {rejected.length ? (
            <>
              <button
                type="button"
                className="adoc-link is-dim adoc-pad"
                data-doc-rejected=""
                onClick={() => useAgentsStore.setState({ isRejectedOpen: !isRejectedOpen })}
              >
                {isRejectedOpen ? "Ocultar" : "Ver"}{" "}
                {plural(rejected.length, "rechazada", "rechazadas")}
              </button>
              {isRejectedOpen ? (
                <ul className="adoc-rejected">
                  {rejected.map((suggestion) => (
                    <li key={suggestion.id}>
                      <del className="adoc-del">{suggestion.after}</del>
                      <small>{dateLabel(suggestion.decidedAt)} · no la vuelve a proponer</small>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : null}
        </>
      );
    if (side === "comments")
      return (
        <section className="adoc-panel">
          {openComments.length ? (
            openComments.map((comment) => (
              <CommentRow
                key={comment.id}
                comment={comment}
                isMentorPage={isMentorPage}
                agentName={agentById(comment.agentId)?.name ?? comment.agentId}
              />
            ))
          ) : (
            <div className="adoc-comment">
              <p className="adoc-note">No hay comentarios abiertos.</p>
            </div>
          )}
          {isMentorPage ? null : (
            <div className="adoc-reply">
              <textarea
                className="adoc-input"
                rows={2}
                data-comment-new=""
                placeholder="Escribe un comentario…"
                aria-label="Nuevo comentario"
                ref={newCommentRef}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || event.shiftKey) return;
                  event.preventDefault();
                  void addComment();
                }}
              />
              <button
                type="button"
                className="gh-fix is-quiet"
                data-comment-add=""
                onClick={() => void addComment()}
              >
                Comentar
              </button>
            </div>
          )}
        </section>
      );
    return <MentorSettings />;
  };

  return (
    <aside className="adoc-side" aria-label="Sugerencias, comentarios y Mentor">
      <div className="adoc-tabs" role="tablist">
        {tabs.map((tab) => (
          <button
            type="button"
            role="tab"
            data-doc-side={tab.value}
            aria-selected={side === tab.value}
            key={tab.value}
            onClick={() => setSide(tab.value)}
          >
            {tab.label}
            {tab.count ? <span className="adoc-num">{tab.count}</span> : null}
          </button>
        ))}
      </div>
      {body()}
    </aside>
  );
};
