import { useMutation } from "@tanstack/react-query";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { AddIcon, CalendarIcon, CategoryIcon, CloseIcon, CodeIcon, CopyIcon, DocumentIcon, FlashIcon, LinkIcon, RocketIcon, SearchIcon, SupportIcon } from "./bot-icons";
import { mascotSrc } from "./bots-query";
import { BOT_TEMPLATES, type BotDraft, type BotTemplate, draftOf, TEMPLATE_CATEGORIES, type TemplateCategory } from "./bot-templates";
import "@/styles/bot-create.css";

// Modal «Plantillas de bots» (como el de Orca): a la izquierda buscar, filtrar por categoría y elegir; a la derecha el
// detalle de la plantilla, con un ejemplo de lo que dice en su chat, qué hace primero y con qué viene. «Usar plantilla»
// abre «Nuevo bot» lleno; «Bot en blanco» lo abre vacío; «Desde un link» lee un SOUL.md o un JSON de una URL.

const CATEGORY_ICONS: Record<TemplateCategory, () => ReactNode> = { codigo: CodeIcon, replica: CopyIcon, publicaciones: RocketIcon, soporte: SupportIcon, planificacion: CalendarIcon };
const CATEGORY_LABEL = Object.fromEntries(TEMPLATE_CATEGORIES.map((category) => [category.id, category.label])) as Record<TemplateCategory, string>;

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const Mascot = ({ template, size }: { template: Pick<BotTemplate, "mascot" | "color">; size: "row" | "head" | "chat" }) => (
  <span className={`bot-tpl-mascot is-${size}`} style={{ background: template.color }}>
    <img src={mascotSrc(template.mascot)} alt="" />
  </span>
);

export const BotTemplatesDialog = ({ onClose, onPick }: { onClose: () => void; onPick: (draft: BotDraft | null) => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<TemplateCategory | "todas">("todas");
  const [selectedId, setSelectedId] = useState(BOT_TEMPLATES[0]?.id ?? "");
  const [isLinkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState("");

  useEffect(() => {
    dialogRef.current?.showModal();
    searchRef.current?.focus();
  }, []);

  const visible = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return BOT_TEMPLATES.filter((template) => {
      if (category !== "todas" && template.category !== category) return false;
      const haystack = normalize(`${template.name} ${template.summary} ${CATEGORY_LABEL[template.category]}`);
      return words.every((word) => haystack.includes(word));
    });
  }, [query, category]);
  const groups = TEMPLATE_CATEGORIES.map((entry) => ({ ...entry, templates: visible.filter((template) => template.category === entry.id) })).filter((group) => group.templates.length);
  const selected = visible.find((template) => template.id === selectedId) ?? visible[0];

  const fromLink = useMutation({
    mutationFn: () => apiRequest<{ draft: BotDraft }>("/bots/desde-link", { method: "POST", body: { url: link.trim() } }),
    onSuccess: ({ draft }) => pick(draft),
  });

  const close = () => {
    dialogRef.current?.close();
    onClose();
  };
  const pick = (draft: BotDraft | null) => {
    dialogRef.current?.close();
    onPick(draft);
  };
  const moveSelection = (delta: number) => {
    if (!visible.length) return;
    const index = Math.max(0, visible.findIndex((template) => template.id === selected?.id));
    const next = visible[(index + delta + visible.length) % visible.length];
    if (!next) return;
    setSelectedId(next.id);
    document.getElementById(`bot-tpl-${next.id}`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <dialog
      ref={dialogRef}
      className="bot-tpl"
      aria-labelledby="bot-tpl-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) close();
      }}
    >
      <section className="bot-tpl-list">
        <header className="bot-tpl-head">
          <h2 id="bot-tpl-title">Plantillas de bots</h2>
          <button type="button" className="bot-tpl-ghost" onClick={() => setLinkOpen(!isLinkOpen)} aria-expanded={isLinkOpen}>
            <LinkIcon />
            Desde un link
          </button>
          <button type="button" className="bot-tpl-pill" onClick={() => pick(null)}>
            <AddIcon />
            Bot en blanco
          </button>
        </header>

        {isLinkOpen && (
          <form
            className="bot-tpl-link"
            onSubmit={(event) => {
              event.preventDefault();
              if (link.trim() && !fromLink.isPending) fromLink.mutate();
            }}
          >
            <input autoFocus type="url" value={link} onChange={(event) => setLink(event.target.value)} placeholder="Pega el link de un SOUL.md o un JSON" aria-label="Link de la plantilla" />
            <button type="submit" disabled={!link.trim() || fromLink.isPending}>
              {fromLink.isPending ? "Leyendo…" : "Abrir"}
            </button>
          </form>
        )}
        {fromLink.error && <p className="bot-tpl-error">{fromLink.error.message}</p>}

        <label className="bot-tpl-search">
          <SearchIcon />
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar plantillas"
            aria-label="Buscar plantillas"
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                moveSelection(event.key === "ArrowDown" ? 1 : -1);
              }
              if (event.key === "Enter" && selected) {
                event.preventDefault();
                pick(draftOf(selected));
              }
            }}
          />
        </label>

        <div className="bot-tpl-chips" role="tablist" aria-label="Categorías">
          <button type="button" role="tab" aria-selected={category === "todas"} onClick={() => setCategory("todas")}>
            <CategoryIcon />
            Todas
          </button>
          {TEMPLATE_CATEGORIES.map((entry) => {
            const Icon = CATEGORY_ICONS[entry.id];
            return (
              <button key={entry.id} type="button" role="tab" aria-selected={category === entry.id} onClick={() => setCategory(entry.id)}>
                <Icon />
                {entry.label}
              </button>
            );
          })}
        </div>

        <div className="bot-tpl-scroll">
          {groups.map((group) => {
            const Icon = CATEGORY_ICONS[group.id];
            return (
              <div key={group.id} className="bot-tpl-group">
                <p className="bot-tpl-group-label">
                  <Icon />
                  {group.label}
                </p>
                {group.templates.map((template) => (
                  <div key={template.id} id={`bot-tpl-${template.id}`} className="bot-tpl-row" aria-current={template.id === selected?.id} onMouseEnter={() => setSelectedId(template.id)} onClick={() => setSelectedId(template.id)}>
                    <Mascot template={template} size="row" />
                    <span className="bot-tpl-row-text">
                      <strong>{template.name}</strong>
                      <em>{template.summary}</em>
                    </span>
                    <button type="button" className="bot-tpl-use" onClick={() => pick(draftOf(template))}>
                      Usar
                    </button>
                  </div>
                ))}
              </div>
            );
          })}
          {!groups.length && (
            <div className="bot-tpl-empty">
              <p>Ninguna plantilla coincide con «{query}».</p>
              <button type="button" className="bot-tpl-pill" onClick={() => pick({ name: query.trim(), description: "", mascot: "A1", color: "#7dd3fc" })}>
                <AddIcon />
                Crear «{query.trim()}» en blanco
              </button>
            </div>
          )}
        </div>
      </section>

      <aside className="bot-tpl-detail">
        <button type="button" className="bot-tpl-close" onClick={close} aria-label="Cerrar">
          <CloseIcon />
        </button>
        {selected && (
          <div key={selected.id} className="bot-tpl-detail-body">
            <div className="bot-tpl-detail-head">
              <Mascot template={selected} size="head" />
              <div>
                <h3>{selected.name}</h3>
                <p>{CATEGORY_LABEL[selected.category]} · de Hanami</p>
              </div>
            </div>
            <p className="bot-tpl-description">{selected.description}</p>
            <button type="button" className="bot-tpl-primary" onClick={() => pick(draftOf(selected))}>
              Usar plantilla…
            </button>

            <div className="bot-tpl-chat">
              <p className="bot-tpl-chat-who">
                <Mascot template={selected} size="chat" />
                <strong>{selected.name}</strong> en su chat
              </p>
              {selected.sample.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>

            <p className="bot-tpl-label">Qué hace primero</p>
            <p className="bot-tpl-text">{selected.firstSteps}</p>

            <p className="bot-tpl-label">Viene con</p>
            <ul className="bot-tpl-comes">
              {selected.skills.map((skill) => (
                <li key={skill.name}>
                  <DocumentIcon />
                  <span>
                    <code>{skill.name}</code>
                    <em>{skill.detail}</em>
                  </span>
                </li>
              ))}
              {selected.triggers.map((trigger) => (
                <li key={trigger.name}>
                  <FlashIcon />
                  <span>
                    <strong>{trigger.name}</strong>
                    <em>{trigger.detail}</em>
                  </span>
                  <small>{trigger.when}</small>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </dialog>
  );
};
