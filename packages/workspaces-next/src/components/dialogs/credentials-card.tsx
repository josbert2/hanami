import { notify } from "@/components/notify/notify";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Mochi } from "@/components/mochi/mochi";
import { sendJson, type EditableWorkspace } from "@/components/sidebar/sidebar-api";
import { useNow } from "@/hooks/use-now";
import { mochiColorFor } from "@/utils/mochi-color-for";
import { mochiOutfitFor } from "@/utils/mochi-outfit-for";
import { relativeTime } from "@/utils/relative-time";
import { GUARD_HAPPY_MS, MOCHI_GUARD_PX, MOCHI_GUARD_RESOLUTION_PX, PASSWORD_MASK } from "./dialogs-constants";
import { credentialsQuery, revealPassword } from "./dialogs-queries";
import type { Credential } from "./dialogs-types";
import { BinIcon, CopyIcon, EyeIcon, KeyIcon } from "./dialog-icons";

const CredentialRow = ({ workspaceId, entry, now, onDeleted }: { workspaceId: string; entry: Credential; now: number; onDeleted: () => void }) => {
  const [shownPassword, setShownPassword] = useState<string | null>(null);
  const reveal = () => revealPassword(workspaceId, entry.id);
  return (
    <div className="creds-row" data-cred={entry.id}>
      <span className="creds-key">
        <KeyIcon />
      </span>
      <div className="creds-text">
        <b>
          {entry.label}
          {entry.env === "prod" ? (
            <>
              {" "}
              <i className="creds-prod">Producción</i>
            </>
          ) : null}
        </b>
        <span>
          {entry.origin.replace(/^https?:\/\//, "") || "sin URL"} · {entry.username}
        </span>
      </div>
      <code className="creds-pass" data-cred-pass="" data-shown={shownPassword === null ? undefined : "1"}>
        {shownPassword ?? PASSWORD_MASK}
      </code>
      <span className={entry.source === "claude" ? "creds-who is-ai" : "creds-who"}>
        {entry.source === "claude" ? "la guardó Claude" : "tú"} · {relativeTime(entry.updatedAt, now)}
      </span>
      <span className="creds-acts">
        <button type="button" data-cred-reveal="" title="Ver" aria-label="Ver contraseña" onClick={() => (shownPassword === null ? void reveal().then(setShownPassword, () => setShownPassword("?")) : setShownPassword(null))}>
          <EyeIcon />
        </button>
        <button type="button" data-cred-copy="" title="Copiar contraseña" aria-label="Copiar contraseña" onClick={() => void reveal().then((password) => navigator.clipboard.writeText(password).catch(() => {})).then(() => notify({ kind: "info", title: "Contraseña copiada" })).catch(() => {})}>
          <CopyIcon />
        </button>
        <button type="button" data-cred-delete="" title="Borrar" aria-label="Borrar login" onClick={() => void sendJson(`/workspaces/${workspaceId}/credentials/${entry.id}`, "DELETE").catch(() => {}).then(onDeleted)}>
          <BinIcon />
        </button>
      </span>
    </div>
  );
};

// Credenciales de dev: list (passwords hidden), reveal or copy on demand, add, delete.
export const CredentialsCard = ({ workspace }: { workspace: EditableWorkspace }) => {
  const queryClient = useQueryClient();
  const credentials = useQuery(credentialsQuery(workspace.id));
  const now = useNow();
  const [isHappy, setIsHappy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reload = () => void queryClient.invalidateQueries({ queryKey: credentialsQuery(workspace.id).queryKey });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, String(value)]));
    if (!body.url) body.url = workspace.devUrl || "";
    const saved = await sendJson(`/workspaces/${workspace.id}/credentials`, "POST", body).then(
      () => true,
      (failure: Error) => {
        setError(failure.message);
        return false;
      },
    );
    if (!saved) return;
    setError(null);
    form.reset();
    setIsHappy(true);
    window.setTimeout(() => setIsHappy(false), GUARD_HAPPY_MS);
    reload();
  };

  const entries = credentials.data ?? [];
  return (
    <section className="wss-card wss-span wss-creds" id="wss-creds">
      <div className="creds-head">
        <span className={isHappy ? "mochi-guard is-happy" : "mochi-guard"} aria-hidden="true">
          <Mochi sizePx={MOCHI_GUARD_PX} resolutionPx={MOCHI_GUARD_RESOLUTION_PX} state="idle" color={mochiColorFor(workspace)} emote={workspace.mochiEmote ?? ""} outfit={mochiOutfitFor(workspace)} />
          <i className="guard-cap"></i>
          <i className="guard-badge"></i>
        </span>
        <div>
          <span className="wss-card-title">Credenciales</span>
          <p className="creds-sub">Mochi las cuida cifradas en esta PC, locales y de producción. Lens las ofrece en los logins de la página.</p>
        </div>
      </div>
      <div className="creds-list" id="wss-creds-list">
        {credentials.isPending ? (
          <p className="creds-empty">Cargando…</p>
        ) : entries.length ? (
          entries.map((entry) => <CredentialRow key={entry.id} workspaceId={workspace.id} entry={entry} now={now} onDeleted={reload} />)
        ) : (
          <p className="creds-empty">Todavía no hay logins. Agrega uno abajo o pídele a Claude que guarde el que te pase.</p>
        )}
      </div>
      <form className="creds-add" id="wss-creds-form" autoComplete="off" onSubmit={(event) => void submit(event)}>
        <input name="label" placeholder="Para qué (Panel, Admin…)" maxLength={60} />
        <input name="url" placeholder={`${workspace.devUrl || "http://localhost:3000"}/login`} spellCheck={false} />
        <input name="username" placeholder="usuario o email" required spellCheck={false} />
        <input name="password" type="password" placeholder="contraseña" required autoComplete="new-password" />
        <select name="env" aria-label="Entorno" defaultValue="">
          <option value="">Auto</option>
          <option value="local">Local</option>
          <option value="prod">Producción</option>
        </select>
        <button type="submit" className="wss-lens-open">
          Guardar
        </button>
      </form>
      <p className="creds-note">{error ? `No guardé el login: ${error}` : "Las de producción quedan marcadas y Claude no ve su contraseña: si la necesita, te la pide."}</p>
    </section>
  );
};
