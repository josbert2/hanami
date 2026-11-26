import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useMemo, useState } from "react";
import { notify } from "@/components/notify/notify";
import { foldText } from "@/components/composer/utils/fold-text";
import { relativeTime } from "@/utils/relative-time";
import { type ShortLink, displayHost, hasEnvioKey, iconSrc, linksQuery, shortUrl, updateLink } from "./links-api";
import { LinkEditor } from "./links-editor";
import { QrDesignDialog } from "./links-qr";
import "@/styles/links-view.css";

// Links: el acortador, como Dub. Cada link es <sync>/l/<nombre>, con su QR, vista previa, vencimiento, contraseña y
// clicks. Los envíos seguros se acortan desde su diálogo y aparecen acá marcados como «Envío».

const ALL = "";
const NO_LINKS: ShortLink[] = [];

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);
const COPY = "M8.5 8.5h11v11h-11zM15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2";
const QR = "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2";

const copy = (text: string, what = "Link copiado") =>
  navigator.clipboard.writeText(text).then(
    () => notify({ kind: "info", title: what }),
    () => notify({ kind: "error", title: "No pude copiarlo" }),
  );

const timeLeft = (at: number) => {
  const left = at - Date.now();
  if (left <= 0) return "Venció";
  if (left < 3_600_000) return `Vence en ${Math.ceil(left / 60_000)} min`;
  if (left < 86_400_000) return `Vence en ${Math.round(left / 3_600_000)} h`;
  return `Vence en ${Math.round(left / 86_400_000)} d`;
};

const Favicon = ({ url }: { url: string }) => {
  const [failed, setFailed] = useState(false);
  const letter = displayHost(url).replace(/^www\./, "").charAt(0).toUpperCase() || "?";
  return <span className="links-fav">{failed ? <b>{letter}</b> : <img src={iconSrc(url)} alt="" loading="lazy" onError={() => setFailed(true)} />}</span>;
};

const LinkRow = ({ base, link, onOpen, onQr }: { base: string; link: ShortLink; onOpen: () => void; onQr: () => void }) => {
  const short = shortUrl(base, link);
  const shortLabel = short.replace(/^https?:\/\//, "").replace(/#.*$/, "");
  const expired = link.expiresAt !== null && link.expiresAt < Date.now();
  const missingKey = link.kind === "envio" && !hasEnvioKey(link.id);
  return (
    <li className="links-row" data-expired={expired || undefined}>
      <Favicon url={link.url} />
      <div className="links-row-main">
        <div className="links-row-top">
          <button type="button" className="links-short" onClick={onOpen} title="Abrir">
            {shortLabel}
          </button>
          <button type="button" className="links-mini" aria-label="Copiar el link corto" title={missingKey ? "La llave de este envío está en otro equipo" : "Copiar"} onClick={() => void copy(short)}>
            <Icon d={COPY} />
          </button>
          <button type="button" className="links-mini" aria-label="Código QR" title="Código QR" onClick={onQr}>
            <Icon d={QR} />
          </button>
          {link.kind === "envio" ? <span className="links-badge">Envío</span> : null}
          {link.hasPassword ? <span className="links-badge">Contraseña</span> : null}
        </div>
        <div className="links-row-dest">
          <Icon d="M6 5v6a3 3 0 0 0 3 3h9m-3-3 3 3-3 3" />
          <span>{link.kind === "envio" ? link.comments || "Envío cifrado" : displayHost(link.url)}</span>
          {link.tags.map((tag) => (
            <span key={tag} className="links-tag is-flat">
              {tag}
            </span>
          ))}
        </div>
      </div>
      <div className="links-row-meta">
        <button type="button" className="links-pill" onClick={onOpen} title={link.lastClickAt ? `Último click ${relativeTime(link.lastClickAt)}` : "Sin clicks todavía"}>
          <Icon d="M9 4.5v3M4.5 9h3M5.8 5.8l2.1 2.1M12 11l8 3.2-3.4 1.4L15 19l-3-8Z" />
          <b className="links-num">{link.clicks}</b> {link.clicks === 1 ? "click" : "clicks"}
        </button>
        {link.expiresAt !== null ? (
          <span className="links-pill is-quiet" data-expired={expired || undefined}>
            <Icon d="M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            {timeLeft(link.expiresAt)}
          </span>
        ) : null}
        <span className="links-when">{relativeTime(link.createdAt)}</span>
        <button type="button" className="links-mini" aria-label="Editar" title="Editar" onClick={onOpen}>
          <Icon d="M12 6.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM12 19.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
        </button>
      </div>
    </li>
  );
};

export const LinksView = () => {
  const queryClient = useQueryClient();
  const links = useQuery(linksQuery);
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState(ALL);
  const [editing, setEditing] = useState<ShortLink | "new" | null>(null);
  const [qrFor, setQrFor] = useState<ShortLink | null>(null);
  const deferred = useDeferredValue(query);
  const base = links.data?.base ?? "";
  const all = links.data?.links ?? NO_LINKS;
  const tags = useMemo(() => [...new Set(all.flatMap((link) => link.tags))].sort((first, second) => first.localeCompare(second, "es")), [all]);
  const shown = useMemo(() => {
    const words = foldText(deferred).split(/\s+/).filter(Boolean);
    return all.filter((link) => (tag === ALL || link.tags.includes(tag)) && words.every((word) => foldText(`${link.id} ${link.url} ${link.comments} ${link.title} ${link.tags.join(" ")}`).includes(word)));
  }, [all, tag, deferred]);
  const totalClicks = all.reduce((sum, link) => sum + link.clicks, 0);

  return (
    <div className="links-view">
      <header className="links-head">
        <div className="links-title">
          <h1>Links</h1>
          {links.data ? (
            <span>
              <b className="links-num">{all.length}</b> {all.length === 1 ? "link" : "links"} · <b className="links-num">{totalClicks}</b> clicks
            </span>
          ) : null}
        </div>
        <label className="links-search">
          <Icon d="M11 17.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM16 16l4 4" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Busca por nombre, destino o etiqueta" aria-label="Buscar links" />
        </label>
        <button type="button" className="links-btn" disabled={!links.data} onClick={() => setEditing("new")}>
          <Icon d="M12 5v14M5 12h14" />
          Crear link
        </button>
      </header>

      {tags.length ? (
        <div className="links-filter" role="tablist" aria-label="Etiquetas">
          <button type="button" role="tab" aria-selected={tag === ALL} onClick={() => setTag(ALL)}>
            Todos
          </button>
          {tags.map((name) => (
            <button key={name} type="button" role="tab" aria-selected={tag === name} onClick={() => setTag(name)}>
              {name}
            </button>
          ))}
        </div>
      ) : null}

      {links.isPending ? (
        <ul className="links-list" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <li key={index} className="links-row is-skeleton" />
          ))}
        </ul>
      ) : links.isError ? (
        <div className="links-empty">
          <h2>No pude traer tus links</h2>
          <p>{links.error.message}</p>
        </div>
      ) : !all.length ? (
        <div className="links-empty">
          <div className="links-empty-sample" aria-hidden="true">
            <span className="links-fav">
              <b>L</b>
            </span>
            <span>
              <b>{base.replace(/^https?:\/\//, "")}/l/lanzamiento</b>
              <small>↳ tusitio.com/una/pagina/muy/larga?utm_source=…</small>
            </span>
            <i>0 clicks</i>
          </div>
          <h2>Acorta tu primer link</h2>
          <p>Con su QR, vista previa para redes, vencimiento, contraseña y conteo de clicks.</p>
          <button type="button" className="links-btn" onClick={() => setEditing("new")}>
            Crear link
          </button>
        </div>
      ) : shown.length ? (
        <ul className="links-list">
          {shown.map((link) => (
            <LinkRow key={link.id} base={base} link={link} onOpen={() => setEditing(link)} onQr={() => setQrFor(link)} />
          ))}
        </ul>
      ) : (
        <div className="links-empty">
          <p>Nada con «{deferred.trim() || tag}».</p>
          <button
            type="button"
            className="links-btn is-ghost"
            onClick={() => {
              setQuery("");
              setTag(ALL);
            }}
          >
            Ver todos
          </button>
        </div>
      )}

      {editing ? <LinkEditor key={editing === "new" ? "new" : editing.id} base={base} link={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
      {qrFor ? (
        <QrDesignDialog
          text={shortUrl(base, qrFor)}
          destination={qrFor.url}
          name={qrFor.id}
          color={qrFor.qrColor}
          logo={qrFor.qrLogo}
          onSave={(design) =>
            void updateLink(qrFor.id, design).then(
              () => queryClient.invalidateQueries({ queryKey: ["links"] }),
              (failure: Error) => notify({ kind: "error", title: "No pude guardar el QR", body: failure.message }),
            )
          }
          onClose={() => setQrFor(null)}
        />
      ) : null}
    </div>
  );
};
