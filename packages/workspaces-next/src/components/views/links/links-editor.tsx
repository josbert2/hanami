import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { notify } from "@/components/notify/notify";
import { type LinkChanges, type ShortLink, createLink, deleteLink, fetchPreview, linkQuery, shortUrl, updateLink } from "./links-api";
import { QrDesignDialog, QrImage } from "./links-qr";

// A link, new or open: destination, short name, tags and comments on the left; QR, preview and clicks on the right;
// UTM, expiration and password in the footer, like Dub's link builder.

const UTM_FIELDS = [
  ["utm_source", "Fuente", "google, newsletter"],
  ["utm_medium", "Medio", "cpc, email"],
  ["utm_campaign", "Campaña", "lanzamiento"],
  ["utm_term", "Término", "zapatillas"],
  ["utm_content", "Contenido", "logo, boton"],
] as const;
const EXPIRY_PRESETS = [
  ["1 hora", 3_600_000],
  ["1 día", 86_400_000],
  ["7 días", 604_800_000],
  ["30 días", 2_592_000_000],
] as const;
const PREVIEW_STYLES = [
  ["normal", "Normal"],
  ["facebook", "Facebook"],
  ["linkedin", "LinkedIn"],
  ["x", "X"],
] as const;
type Panel = "utm" | "expira" | "clave" | null;

const validUrl = (text: string) => {
  try {
    return ["http:", "https:"].includes(new URL(text).protocol);
  } catch {
    return false;
  }
};

const toLocalInput = (time: number) => {
  const date = new Date(time - new Date().getTimezoneOffset() * 60_000);
  return date.toISOString().slice(0, 16);
};

const formatDate = (time: number) => new Date(time).toLocaleString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);
const PENCIL = "M13.3 5.7 18.3 10.7M4 20l1-4.5L15.5 5a1.8 1.8 0 0 1 2.5 0l1 1a1.8 1.8 0 0 1 0 2.5L8.5 19 4 20Z";

const Stats = ({ id }: { id: string }) => {
  const detail = useQuery(linkQuery(id));
  const stats = detail.data?.stats;
  if (!stats) return null;
  const peak = Math.max(1, ...stats.days);
  const total = stats.days.reduce((sum, day) => sum + day, 0);
  return (
    <section className="links-card links-stats">
      <div className="links-label-row">
        <span className="links-label">Clicks · 30 días</span>
        <b className="links-num">{total}</b>
      </div>
      <div className="links-bars" role="img" aria-label={`${total} clicks en los últimos 30 días`}>
        {stats.days.map((count, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: one bar per day, fixed order
          <span key={index} style={{ height: `${Math.max(4, (count / peak) * 100)}%` }} data-empty={count ? undefined : "true"} title={`${count} ${count === 1 ? "click" : "clicks"}`} />
        ))}
      </div>
      {stats.referers.length ? (
        <ul className="links-tally">
          {stats.referers.slice(0, 4).map(([name, count]) => (
            <li key={name}>
              <span>{name === "directo" ? "Directo o app" : name}</span>
              <b className="links-num">{count}</b>
            </li>
          ))}
          {stats.devices.map(([name, count]) => (
            <li key={name}>
              <span>{name === "movil" ? "Celular" : "Escritorio"}</span>
              <b className="links-num">{count}</b>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
};

export const LinkEditor = ({ base, link, onClose }: { base: string; link: ShortLink | null; onClose: () => void }) => {
  const queryClient = useQueryClient();
  const ref = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState(link?.url ?? "");
  const [slug, setSlug] = useState(link?.id ?? "");
  const [tags, setTags] = useState<string[]>(link?.tags ?? []);
  const [tagDraft, setTagDraft] = useState("");
  const [comments, setComments] = useState(link?.comments ?? "");
  const [custom, setCustom] = useState(Boolean(link && (link.title || link.description || link.image)));
  const [title, setTitle] = useState(link?.title ?? "");
  const [description, setDescription] = useState(link?.description ?? "");
  const [image, setImage] = useState(link?.image ?? "");
  const [qr, setQr] = useState({ qrColor: link?.qrColor ?? "#000000", qrLogo: link?.qrLogo ?? true });
  const [expiresAt, setExpiresAt] = useState<number | null>(link?.expiresAt ?? null);
  const [password, setPassword] = useState<string | null | undefined>(undefined);
  const [panel, setPanel] = useState<Panel>(null);
  const [previewStyle, setPreviewStyle] = useState<(typeof PREVIEW_STYLES)[number][0]>("normal");
  const [designing, setDesigning] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const isEnvio = link?.kind === "envio";
  const hasPassword = password === undefined ? Boolean(link?.hasPassword) : Boolean(password);

  useEffect(() => ref.current?.showModal(), []);

  const [previewFor, setPreviewFor] = useState(validUrl(url) && !isEnvio ? url : "");
  const og = useQuery({ queryKey: ["links", "preview", previewFor], queryFn: () => fetchPreview(previewFor), enabled: Boolean(previewFor), staleTime: 10 * 60_000 });
  const shown = custom ? { title, description, image } : { title: og.data?.title ?? "", description: og.data?.description ?? "", image: og.data?.image ?? "" };

  const utm = (() => {
    try {
      return new URL(url).searchParams;
    } catch {
      return null;
    }
  })();
  const setUtm = (key: string, value: string) => {
    if (!utm) return;
    const next = new URL(url);
    if (value) next.searchParams.set(key, value);
    else next.searchParams.delete(key);
    setUrl(next.toString());
  };
  const utmCount = UTM_FIELDS.filter(([key]) => utm?.get(key)).length;

  const addTag = (event: KeyboardEvent<HTMLInputElement>) => {
    if ((event.key === "Enter" || event.key === ",") && tagDraft.trim()) {
      event.preventDefault();
      setTags((current) => [...new Set([...current, tagDraft.trim()])]);
      setTagDraft("");
    } else if (event.key === "Backspace" && !tagDraft) setTags((current) => current.slice(0, -1));
  };

  const startCustom = () => {
    if (!custom) {
      setTitle(shown.title);
      setDescription(shown.description);
      setImage(shown.image);
    }
    setCustom(true);
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["links"] });
  const save = useMutation({
    mutationFn: () => {
      const changes: LinkChanges = {
        url: url.trim(),
        tags,
        comments,
        title: custom ? title : "",
        description: custom ? description : "",
        image: custom ? image : "",
        ...qr,
        expiresAt,
        ...(password === undefined ? {} : { password }),
      };
      return link ? updateLink(link.id, changes) : createLink({ ...changes, slug: slug.trim() || undefined });
    },
    onSuccess: (result) => {
      void refresh();
      const short = shortUrl(result.base, result.link);
      if (!link) void navigator.clipboard.writeText(short).then(() => notify({ kind: "info", title: "Link creado y copiado", body: short }), () => {});
      else notify({ kind: "info", title: "Cambios guardados" });
      onClose();
    },
    onError: (failure: Error) => setError(failure.message),
  });
  const remove = useMutation({
    mutationFn: () => deleteLink(link?.id ?? ""),
    onSuccess: () => {
      void refresh();
      notify({ kind: "info", title: "Link borrado" });
      onClose();
    },
    onError: (failure: Error) => setError(failure.message),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!validUrl(url.trim())) return setError("Pega un link que empiece con http:// o https://");
    save.mutate();
  };

  const short = link ? shortUrl(base, link) : `${base.replace(/\/$/, "")}/l/${slug || "…"}`;
  const host = base.replace(/^https?:\/\//, "").replace(/\/$/, "");

  return (
    <dialog
      ref={ref}
      className="links-dialog links-editor"
      aria-labelledby="links-editor-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!designing) onClose();
      }}
    >
      <form onSubmit={submit} autoComplete="off">
        <header className="links-editor-head">
          <span className="links-crumb">Links</span>
          <Icon d="m9 6 6 6-6 6" />
          <h2 id="links-editor-title">{link ? `${host}/l/${link.id}` : "Nuevo link"}</h2>
          <button type="button" className="links-icon-btn links-editor-x" aria-label="Cerrar" onClick={onClose}>
            <Icon d="m7 7 10 10M17 7 7 17" />
          </button>
        </header>

        <div className="links-editor-body">
          <div className="links-editor-main">
            <label className="links-field">
              <span className="links-label">Destino</span>
              <input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                onBlur={() => !isEnvio && validUrl(url.trim()) && setPreviewFor(url.trim())}
                placeholder="https://tusitio.com/una-pagina-larga"
                disabled={isEnvio}
                autoFocus={!link}
                inputMode="url"
              />
              {isEnvio ? <small className="links-hint">Envío cifrado: el destino no lleva la llave, la llave va solo en el link que copias.</small> : null}
            </label>

            <label className="links-field">
              <span className="links-label">
                Link corto
                {link ? (
                  <span className="links-lock" title="El nombre no se cambia después de crearlo">
                    <Icon d="M7 10V8a5 5 0 0 1 10 0v2M6.5 10h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-7A1.5 1.5 0 0 1 6.5 10Z" />
                  </span>
                ) : null}
              </span>
              <span className="links-slug" data-locked={link ? "true" : undefined}>
                <span>{host}/l/</span>
                <input value={slug} onChange={(event) => setSlug(event.target.value.replace(/[^A-Za-z0-9_-]/g, ""))} placeholder="al azar" disabled={Boolean(link)} maxLength={64} spellCheck={false} />
              </span>
            </label>

            <label className="links-field">
              <span className="links-label">Etiquetas</span>
              <span className="links-tags-input">
                {tags.map((tag) => (
                  <span key={tag} className="links-tag">
                    {tag}
                    <button type="button" aria-label={`Quitar ${tag}`} onClick={() => setTags((current) => current.filter((other) => other !== tag))}>
                      <Icon d="m8 8 8 8M16 8l-8 8" />
                    </button>
                  </span>
                ))}
                <input value={tagDraft} onChange={(event) => setTagDraft(event.target.value)} onKeyDown={addTag} placeholder={tags.length ? "" : "Escribe y pulsa Enter"} />
              </span>
            </label>

            <label className="links-field">
              <span className="links-label">Comentarios</span>
              <textarea rows={4} value={comments} onChange={(event) => setComments(event.target.value)} placeholder="Para qué es, a quién se lo mandaste…" maxLength={5000} />
            </label>

            {panel === "utm" ? (
              <fieldset className="links-panel">
                <legend>Parámetros UTM</legend>
                {utm ? (
                  <div className="links-utm">
                    {UTM_FIELDS.map(([key, label, hint]) => (
                      <label key={key} className="links-field">
                        <span className="links-label">{label}</span>
                        <input value={utm.get(key) ?? ""} onChange={(event) => setUtm(key, event.target.value)} placeholder={hint} />
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="links-hint">Primero pega el destino.</p>
                )}
              </fieldset>
            ) : null}
            {panel === "expira" ? (
              <fieldset className="links-panel">
                <legend>Vencimiento</legend>
                <div className="links-chips">
                  <button type="button" aria-pressed={expiresAt === null} onClick={() => setExpiresAt(null)}>
                    Nunca
                  </button>
                  {EXPIRY_PRESETS.map(([label, ms]) => (
                    <button key={label} type="button" onClick={() => setExpiresAt(Date.now() + ms)}>
                      {label}
                    </button>
                  ))}
                </div>
                <label className="links-field">
                  <span className="links-label">O una fecha</span>
                  <input type="datetime-local" value={expiresAt ? toLocalInput(expiresAt) : ""} onChange={(event) => setExpiresAt(event.target.value ? new Date(event.target.value).getTime() : null)} />
                </label>
              </fieldset>
            ) : null}
            {panel === "clave" ? (
              <fieldset className="links-panel">
                <legend>Contraseña</legend>
                <label className="links-field">
                  <span className="links-label">{link?.hasPassword && password === undefined ? "Ya tiene una; escribe otra para cambiarla" : "Se pide antes de abrir el link"}</span>
                  <input type="password" value={password ?? ""} onChange={(event) => setPassword(event.target.value || undefined)} autoComplete="new-password" placeholder="Contraseña" />
                </label>
                {hasPassword ? (
                  <button type="button" className="links-btn is-ghost is-small" onClick={() => setPassword(null)}>
                    Quitar la contraseña
                  </button>
                ) : null}
              </fieldset>
            ) : null}
          </div>

          <aside className="links-editor-side">
            <section className="links-card">
              <div className="links-label-row">
                <span className="links-label">Código QR</span>
                <button type="button" className="links-icon-btn" aria-label="Diseño del QR" title="Diseño del QR" onClick={() => setDesigning(true)}>
                  <Icon d={PENCIL} />
                </button>
              </div>
              <button type="button" className="links-qr-box" onClick={() => setDesigning(true)} aria-label="Abrir el diseño del QR">
                <QrImage text={short} color={qr.qrColor} logoFor={qr.qrLogo && validUrl(url) ? url : null} />
              </button>
            </section>

            {isEnvio ? null : (
              <section className="links-card">
                <div className="links-label-row">
                  <span className="links-label">Vista previa</span>
                  <button type="button" className="links-icon-btn" aria-label="Personalizar la vista previa" title="Personalizar" aria-pressed={custom} onClick={() => (custom ? setCustom(false) : startCustom())}>
                    <Icon d={PENCIL} />
                  </button>
                </div>
                <div className="links-seg" role="tablist" aria-label="Cómo se ve en">
                  {PREVIEW_STYLES.map(([id, label]) => (
                    <button key={id} type="button" role="tab" aria-selected={previewStyle === id} onClick={() => setPreviewStyle(id)}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="links-og" data-style={previewStyle}>
                  {shown.image ? <img src={shown.image} alt="" className="links-og-img" /> : <span className="links-og-img is-empty">{og.isFetching ? "Leyendo el sitio…" : "Sin imagen"}</span>}
                  <span className="links-og-text">
                    {previewStyle === "x" ? null : <small>{validUrl(url) ? new URL(url).host : host}</small>}
                    <b>{shown.title || "Sin título"}</b>
                    {previewStyle === "normal" || previewStyle === "facebook" ? <span>{shown.description || "Sin descripción"}</span> : null}
                  </span>
                </div>
                {custom ? (
                  <div className="links-og-edit">
                    <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Título" maxLength={300} aria-label="Título de la vista previa" />
                    <textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Descripción" maxLength={600} aria-label="Descripción de la vista previa" />
                    <input value={image} onChange={(event) => setImage(event.target.value)} placeholder="https://… imagen (1200×630)" inputMode="url" aria-label="Imagen de la vista previa" />
                  </div>
                ) : null}
              </section>
            )}

            {link ? <Stats id={link.id} /> : null}
          </aside>
        </div>

        {error ? (
          <p className="links-error" role="alert">
            {error}
          </p>
        ) : null}

        <footer className="links-editor-foot">
          <div className="links-foot-tools">
            <button type="button" className="links-tool" aria-pressed={panel === "utm"} onClick={() => setPanel(panel === "utm" ? null : "utm")} disabled={isEnvio}>
              <Icon d="M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />
              UTM{utmCount ? <em>{utmCount}</em> : null}
            </button>
            <button type="button" className="links-tool" aria-pressed={panel === "expira"} onClick={() => setPanel(panel === "expira" ? null : "expira")}>
              <Icon d="M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              {expiresAt ? `Vence ${formatDate(expiresAt)}` : "Vencimiento"}
            </button>
            <button type="button" className="links-tool" aria-pressed={panel === "clave"} onClick={() => setPanel(panel === "clave" ? null : "clave")}>
              <Icon d="M7 10V8a5 5 0 0 1 10 0v2M6.5 10h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-7A1.5 1.5 0 0 1 6.5 10Z" />
              {hasPassword ? "Con contraseña" : "Contraseña"}
            </button>
          </div>
          {link ? (
            confirmDelete ? (
              <button type="button" className="links-btn is-danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
                Sí, borrar {link.clicks ? `(${link.clicks} clicks)` : ""}
              </button>
            ) : (
              <button type="button" className="links-btn is-ghost" onClick={() => setConfirmDelete(true)}>
                Borrar
              </button>
            )
          ) : null}
          <button type="submit" className="links-btn" disabled={save.isPending}>
            {save.isPending ? "Guardando…" : link ? "Guardar cambios" : "Crear link"}
          </button>
        </footer>
      </form>

      {designing ? (
        <QrDesignDialog
          text={short}
          destination={validUrl(url) ? url : `${base}/`}
          name={link?.id ?? (slug || "link")}
          color={qr.qrColor}
          logo={qr.qrLogo}
          onSave={setQr}
          onClose={() => setDesigning(false)}
        />
      ) : null}
    </dialog>
  );
};

