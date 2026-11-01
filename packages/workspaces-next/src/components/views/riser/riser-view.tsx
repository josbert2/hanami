import { useEffect, useRef, useState } from "react";
import { readStoredText } from "@/utils/read-stored-text";
import { RISER_DEFAULT_URL, RISER_FRAME_NAME, RISER_KEY_STORAGE_KEY, RISER_URL_STORAGE_KEY } from "./riser-constants";

const store = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Without storage the password only lasts this visit.
  }
};

// Riser: the talking-head video wizard (riser.josbert.dev, Claude Code on the VPS) inside Workspaces. Its app runs
// in a frame; Riser asks for a password, so on open a hidden form posts it to /entrar inside the frame and Riser leaves
// a partitioned session cookie there (the browser's Basic Auth prompt doesn't show inside frames).
export const RiserView = () => {
  const [url, setUrl] = useState(() => readStoredText(RISER_URL_STORAGE_KEY) || RISER_DEFAULT_URL);
  const [key, setKey] = useState(() => readStoredText(RISER_KEY_STORAGE_KEY) ?? "");
  const [draftUrl, setDraftUrl] = useState(url);
  const [draftKey, setDraftKey] = useState("");
  const [isEditing, setEditing] = useState(!key);
  const [frameKey, setFrameKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const base = url.replace(/\/+$/, "");
  const isReady = Boolean(key) && !isEditing;

  // Each (re)load logs in again: the cookie may have expired or the password changed.
  useEffect(() => {
    if (isReady) formRef.current?.submit();
  }, [isReady, frameKey, base, key]);

  const save = () => {
    const nextUrl = draftUrl.trim() || RISER_DEFAULT_URL;
    const nextKey = draftKey.trim() || key;
    store(RISER_URL_STORAGE_KEY, nextUrl);
    store(RISER_KEY_STORAGE_KEY, nextKey);
    setUrl(nextUrl);
    setKey(nextKey);
    setDraftKey("");
    setEditing(false);
  };

  return (
    <section className="copy-view" id="riser-view">
      <header className="cv-head">
        <div className="cv-title">
          <h1>Riser</h1>
          <span className="cv-status" data-tone={isReady ? "ok" : "wait"}>
            <i />
            {isReady ? base.replace(/^https?:\/\//, "") : "Falta la contraseña"}
          </span>
        </div>
        <div className="cv-actions">
          <button type="button" className="cv-btn" title="Cambiar la dirección o la contraseña de Riser" onClick={() => (setDraftUrl(url), setEditing(true))}>
            Conexión
          </button>
          <button type="button" className="cv-btn" title="Recargar Riser" disabled={!isReady} onClick={() => setFrameKey((current) => current + 1)}>
            Recargar
          </button>
          <a className="cv-btn is-primary" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }} href={`${base}/`} target="_blank" rel="noreferrer">
            Abrir aparte
          </a>
        </div>
      </header>
      <div className="cv-body">
        <form ref={formRef} method="post" action={`${base}/entrar`} target={RISER_FRAME_NAME} hidden>
          <input type="hidden" name="clave" value={key} readOnly />
        </form>
        <iframe key={frameKey} name={RISER_FRAME_NAME} className="cv-frame" title="Riser" hidden={!isReady} allow="clipboard-write" />
        <div className="cv-empty" hidden={isReady}>
          <form
            style={{ display: "grid", gap: 12, width: "min(380px, 100%)", textAlign: "left" }}
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <p className="cv-hint">Riser produce videos hablados con Claude Code en tu servidor. La contraseña la imprimió la instalación (también está en /home/riser/.riser-pass del VPS).</p>
            <label className="cv-field">
              <span>Dirección</span>
              <input className="cv-input" value={draftUrl} onChange={(event) => setDraftUrl(event.target.value)} placeholder={RISER_DEFAULT_URL} />
            </label>
            <label className="cv-field">
              <span>Contraseña</span>
              <input className="cv-input" type="password" autoComplete="off" value={draftKey} onChange={(event) => setDraftKey(event.target.value)} placeholder={key ? "Deja vacío para mantener la actual" : ""} />
            </label>
            <div className="cv-port-actions">
              {key ? (
                <button type="button" className="cv-btn" onClick={() => setEditing(false)}>
                  Cancelar
                </button>
              ) : null}
              <button type="submit" className="cv-btn is-primary" disabled={!draftKey.trim() && !key}>
                Conectar
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};
