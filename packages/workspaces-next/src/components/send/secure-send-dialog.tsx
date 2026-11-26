import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { apiRequest } from "@/api/client";
import { notify } from "@/components/notify/notify";
import { formatBytes } from "@/components/views/attachments/utils/format-bytes";
import { shortenEnvio } from "@/components/views/links/links-api";
import { type SendItem, type SendKind, sealSend } from "./secure-send-crypto";
import "@/styles/secure-send.css";

// Enviar seguro (como Bitwarden Send): texto, link, clave, env o archivo en un link cifrado que vence solo. Se elige
// cuándo vence, cuántas veces se abre, cuánto se ve una vez abierto y una contraseña opcional. Pasa por Lens Sync.

export interface SendPreset {
  kind?: SendKind;
  title?: string;
  file?: { name: string; type: string; url: string; size: number };
}

interface SendState {
  preset: SendPreset | null;
  open: (preset?: SendPreset) => void;
  close: () => void;
}

export const useSecureSend = create<SendState>((set) => ({
  preset: null,
  open: (preset = {}) => set({ preset }),
  close: () => set({ preset: null }),
}));

interface ShareRow {
  id: string;
  name: string;
  kind: SendKind;
  views: number;
  maxViews: number | null;
  expiresAt: number;
  isActive: boolean;
  hasPassword: boolean;
  viewSeconds: number | null;
  fileSize: number | null;
}

const KINDS: { id: SendKind; label: string }[] = [
  { id: "text", label: "Texto" },
  { id: "url", label: "Link" },
  { id: "secret", label: "Clave" },
  { id: "env", label: "Env" },
  { id: "file", label: "Archivo" },
];
const KIND_LABEL = Object.fromEntries(KINDS.map((kind) => [kind.id, kind.label])) as Record<SendKind, string>;
const EXPIRES = [
  ["10 minutos", 600_000],
  ["1 hora", 3_600_000],
  ["1 día", 86_400_000],
  ["7 días", 604_800_000],
  ["30 días", 2_592_000_000],
] as const;
const VIEWS = [
  ["1 vez", 1],
  ["3 veces", 3],
  ["10 veces", 10],
  ["Sin límite", null],
] as const;
const SECONDS = [
  ["Sin límite", null],
  ["30 segundos", 30],
  ["1 minuto", 60],
  ["5 minutos", 300],
  ["30 minutos", 1800],
] as const;
const MAX_FILE_BYTES = 200 * 1024 * 1024;

const sharesQuery = { queryKey: ["send", "shares"], queryFn: () => apiRequest<{ base: string; shares: ShareRow[] }>("/send"), staleTime: 15_000, retry: false };

const timeLeft = (time: number) => {
  const minutes = Math.round((time - Date.now()) / 60_000);
  if (minutes <= 0) return "vencido";
  if (minutes < 60) return `vence en ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `vence en ${hours} h` : `vence en ${Math.round(hours / 24)} días`;
};

export const SecureSendDialog = () => {
  const preset = useSecureSend((state) => state.preset);
  const close = useSecureSend((state) => state.close);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (preset) dialogRef.current?.showModal();
  }, [preset]);

  if (!preset) return null;
  return createPortal(
    <dialog
      ref={dialogRef}
      className="send-dialog"
      aria-labelledby="send-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => event.target === event.currentTarget && close()}
    >
      <SendBody preset={preset} onClose={close} />
    </dialog>,
    document.body,
  );
};

const SendBody = ({ preset, onClose }: { preset: SendPreset; onClose: () => void }) => {
  const queryClient = useQueryClient();
  const shares = useQuery(sharesQuery);
  const [tab, setTab] = useState<"new" | "mine">("new");
  const [kind, setKind] = useState<SendKind>(preset.kind ?? (preset.file ? "file" : "text"));
  const [title, setTitle] = useState(preset.title ?? preset.file?.name ?? "");
  const [fields, setFields] = useState({ text: "", url: "", site: "", username: "", password: "", env: "", note: "" });
  const [picked, setPicked] = useState<File | null>(null);
  const [expires, setExpires] = useState(2);
  const [views, setViews] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [isOver, setIsOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = (name: keyof typeof fields) => (event: { target: { value: string } }) => setFields((current) => ({ ...current, [name]: event.target.value }));
  const file = picked ? { name: picked.name, type: picked.type, size: picked.size } : (preset.file ?? null);

  const pick = (chosen?: File | null) => {
    if (!chosen) return;
    if (chosen.size > MAX_FILE_BYTES) return setError("El archivo pesa más de 200 MB.");
    setError("");
    setPicked(chosen);
    if (!title) setTitle(chosen.name);
  };

  const build = (): SendItem => {
    const name = title.trim() || KIND_LABEL[kind];
    const note = fields.note.trim() || undefined;
    if (kind === "text") {
      if (!fields.text.trim()) throw new Error("Escribe el texto.");
      return { v: 2, kind, title: name, text: fields.text, note };
    }
    if (kind === "url") {
      if (!/^https?:\/\/\S+$/i.test(fields.url.trim())) throw new Error("El link tiene que empezar con http:// o https://.");
      return { v: 2, kind, title: name, url: fields.url.trim(), note };
    }
    if (kind === "secret") {
      if (!fields.password) throw new Error("Falta la contraseña a compartir.");
      return { v: 2, kind, title: name, site: fields.site.trim() || undefined, username: fields.username.trim() || undefined, password: fields.password, note };
    }
    if (kind === "env") {
      if (!fields.env.trim()) throw new Error("Pega el env.");
      return { v: 2, kind, title: name, text: fields.env };
    }
    if (!file) throw new Error("Elige un archivo.");
    return { v: 2, kind, title: name, note, file: { name: file.name, type: file.type, size: file.size, iv: "" } };
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      const item = build();
      setBusy("Cifrando…");
      let blob: Blob | undefined;
      if (kind === "file") blob = picked ?? (await fetch(preset.file?.url ?? "").then((answer) => (answer.ok ? answer.blob() : Promise.reject(new Error("No se pudo leer el archivo")))));
      const sealed = await sealSend(item, blob);
      setBusy("Creando el link…");
      const created = await apiRequest<{ id: string; base: string }>("/send", {
        method: "POST",
        body: { name: item.title, kind, data: sealed.data, expiresIn: EXPIRES[expires]?.[1], maxViews: VIEWS[views]?.[1] ?? null, viewSeconds: SECONDS[seconds]?.[1] ?? null, password: password || undefined },
      });
      if (sealed.fileBytes) {
        setBusy("Subiendo el archivo cifrado…");
        const answer = await fetch(`/api/send/${encodeURIComponent(created.id)}/file`, { method: "PUT", body: sealed.fileBytes, headers: { "Content-Type": "application/octet-stream" } });
        if (!answer.ok) throw new Error(((await answer.json().catch(() => ({}))) as { error?: string }).error ?? "No se pudo subir el archivo");
      }
      const url = `${created.base.replace(/\/$/, "")}/s/#${created.id}.${sealed.keyText}`;
      setLink(url);
      void navigator.clipboard.writeText(url).then(() => notify({ kind: "info", title: "Link copiado" }), () => {});
      void queryClient.invalidateQueries({ queryKey: ["send"] });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy(null);
    }
  };

  const shorten = async () => {
    setBusy("Acortando…");
    try {
      const short = await shortenEnvio(link, title.trim() || KIND_LABEL[kind]);
      setLink(short);
      void navigator.clipboard.writeText(short).then(() => notify({ kind: "info", title: "Link corto copiado" }), () => {});
      void queryClient.invalidateQueries({ queryKey: ["links"] });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setBusy(null);
    }
  };

  const revoke = (id: string) =>
    apiRequest(`/send/${encodeURIComponent(id)}`, { method: "DELETE" }).then(
      () => queryClient.invalidateQueries({ queryKey: ["send"] }),
      (caught) => notify({ kind: "error", title: "No se pudo anular", body: caught instanceof Error ? caught.message : String(caught) }),
    );

  return (
    <div className="send-panel">
      <header className="send-head">
        <span className="send-lock" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M6 10V8c0-3.31 1-6 6-6s6 2.69 6 6v2M12 18.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM17 22H7c-4 0-5-1-5-5v-2c0-4 1-5 5-5h10c4 0 5 1 5 5v2c0 4-1 5-5 5Z" />
          </svg>
        </span>
        <div className="send-head-text">
          <h2 id="send-title">Enviar seguro</h2>
          <p>Se cifra aquí; la llave va solo en el link.</p>
        </div>
        <div className="send-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "new"} onClick={() => setTab("new")}>
            Nuevo
          </button>
          <button type="button" role="tab" aria-selected={tab === "mine"} onClick={() => setTab("mine")}>
            Mis envíos
          </button>
        </div>
        <button type="button" className="send-close" aria-label="Cerrar" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m7 7 10 10M17 7 7 17" />
          </svg>
        </button>
      </header>

      {tab === "mine" ? (
        <div className="send-mine">
          {shares.isPending ? <p className="send-muted">Cargando…</p> : null}
          {shares.isError ? <p className="send-error">{shares.error.message}</p> : null}
          {shares.data && !shares.data.shares.length ? <p className="send-muted">Todavía no mandaste nada.</p> : null}
          {shares.data?.shares.map((share) => (
            <div key={share.id} className="send-row" data-active={share.isActive || undefined}>
              <span className="send-kind-tag">{KIND_LABEL[share.kind] ?? "Env"}</span>
              <span className="send-row-text">
                <b>{share.name}</b>
                <small>
                  {[
                    share.maxViews === null ? `${share.views} ${share.views === 1 ? "vista" : "vistas"}` : `${share.views} de ${share.maxViews} vistas`,
                    share.hasPassword ? "con contraseña" : "",
                    share.viewSeconds ? `se ve ${share.viewSeconds < 60 ? `${share.viewSeconds} s` : `${Math.round(share.viewSeconds / 60)} min`}` : "",
                    share.fileSize ? formatBytes(share.fileSize) : "",
                    share.isActive ? timeLeft(share.expiresAt) : "ya no sirve",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </span>
              {share.isActive ? (
                <button type="button" className="send-ghost" onClick={() => void revoke(share.id)}>
                  Anular
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <form className="send-form" onSubmit={(event) => void submit(event)} autoComplete="off">
          <div className="send-kinds" role="radiogroup" aria-label="Qué compartes">
            {KINDS.map((entry) => (
              <button type="button" role="radio" key={entry.id} aria-checked={kind === entry.id} onClick={() => setKind(entry.id)}>
                {entry.label}
              </button>
            ))}
          </div>

          <label className="send-field">
            <span>Nombre</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Para reconocerlo en tu lista" />
          </label>

          {kind === "text" ? (
            <label className="send-field">
              <span>Texto</span>
              <textarea rows={6} value={fields.text} onChange={set("text")} placeholder="Lo que quieras mandar" />
            </label>
          ) : null}
          {kind === "url" ? (
            <label className="send-field">
              <span>Link</span>
              <input type="url" value={fields.url} onChange={set("url")} placeholder="https://" />
            </label>
          ) : null}
          {kind === "secret" ? (
            <div className="send-grid">
              <label className="send-field">
                <span>Sitio</span>
                <input value={fields.site} onChange={set("site")} placeholder="github.com" />
              </label>
              <label className="send-field">
                <span>Usuario</span>
                <input value={fields.username} onChange={set("username")} />
              </label>
              <label className="send-field is-wide">
                <span>Contraseña</span>
                <input type="password" value={fields.password} onChange={set("password")} autoComplete="new-password" />
              </label>
            </div>
          ) : null}
          {kind === "env" ? (
            <label className="send-field">
              <span>Env</span>
              <textarea rows={8} className="is-mono" value={fields.env} onChange={set("env")} placeholder="API_KEY=…" />
            </label>
          ) : null}
          {kind === "file" ? (
            <button
              type="button"
              className="send-drop"
              data-over={isOver || undefined}
              data-filled={file ? true : undefined}
              onClick={() => fileRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setIsOver(true);
              }}
              onDragLeave={() => setIsOver(false)}
              onDrop={(event) => {
                event.preventDefault();
                setIsOver(false);
                pick(event.dataTransfer.files[0]);
              }}
            >
              <b>{file ? file.name : "Arrastra un archivo o una imagen"}</b>
              <small>{file ? `${formatBytes(file.size)} · toca para cambiarlo` : "Hasta 200 MB. Se cifra antes de salir de este equipo."}</small>
              <input ref={fileRef} type="file" hidden onChange={(event) => pick(event.target.files?.[0])} />
            </button>
          ) : null}
          {kind !== "env" ? (
            <label className="send-field">
              <span>Nota (opcional)</span>
              <input value={fields.note} onChange={set("note")} maxLength={500} />
            </label>
          ) : null}

          <fieldset className="send-options">
            <legend>Opciones</legend>
            <label className="send-field">
              <span>Vence en</span>
              <select value={expires} onChange={(event) => setExpires(Number(event.target.value))}>
                {EXPIRES.map(([label], index) => (
                  <option key={label} value={index}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="send-field">
              <span>Se puede abrir</span>
              <select value={views} onChange={(event) => setViews(Number(event.target.value))}>
                {VIEWS.map(([label], index) => (
                  <option key={label} value={index}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="send-field">
              <span>Se ve durante</span>
              <select value={seconds} onChange={(event) => setSeconds(Number(event.target.value))}>
                {SECONDS.map(([label], index) => (
                  <option key={label} value={index}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="send-field">
              <span>Contraseña (opcional)</span>
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" placeholder="Pídela al abrir" />
            </label>
          </fieldset>

          {error ? (
            <p className="send-error" role="alert">
              {error}
            </p>
          ) : null}
          {link ? (
            <div className="send-result">
              <input readOnly value={link} aria-label="Link" onFocus={(event) => event.currentTarget.select()} />
              <button type="button" className="send-ghost" onClick={() => void navigator.clipboard.writeText(link).then(() => notify({ kind: "info", title: "Link copiado" }))}>
                Copiar
              </button>
              {link.includes("/s/#") ? (
                <button type="button" className="send-ghost" disabled={Boolean(busy)} title="Un link más corto en Links, con QR y clicks; la llave sigue solo en el link" onClick={() => void shorten()}>
                  Acortar
                </button>
              ) : null}
            </div>
          ) : null}
          <footer className="send-foot">
            <span className="send-muted">{EXPIRES[expires]?.[0]} · {VIEWS[views]?.[0].toLowerCase()}{password ? " · con contraseña" : ""}</span>
            <button type="submit" className="send-primary" disabled={Boolean(busy)}>
              {busy ?? (link ? "Crear otro link" : "Crear link")}
            </button>
          </footer>
        </form>
      )}
    </div>
  );
};
