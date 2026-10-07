import { memo } from "react";
import { CopyIcon, OpenIcon, SparkIcon, TrashIcon } from "./tabs-icons";
import type { SavedTab } from "./tabs-types";

interface TabCardProps {
  tab: SavedTab;
  categoryColor: string;
  categoryOptions: string[];
  isFlashing: boolean;
  onTag: (tag: string) => void;
  onDelete: (id: string) => void;
  onCategory: (id: string, category: string) => void;
}

const TAGS_SHOWN = 3;
const hostOf = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0] ?? url;

// A saved tab as a gallery card: its preview image (the og:image already saved) or a gradient of its category's
// color with its name, the category on top (a select to change it), and «para qué» in Spanish instead of the
// page's own description. Open, copy and remove show on hover.
export const TabCard = memo(({ tab, categoryColor, categoryOptions, isFlashing, onTag, onDelete, onCategory }: TabCardProps) => {
  const isBusy = tab.state === "leyendo" || tab.state === "pensando";
  const name = tab.siteName || tab.title || hostOf(tab.url);
  const className = ["tab-gcard", isBusy && "is-busy", isFlashing && "is-flash"].filter(Boolean).join(" ");
  return (
    <article className={className} data-tab={tab.id} style={{ "--cat": categoryColor }}>
      <a className="tab-shot" href={tab.url} target="_blank" rel="noopener" data-tab-open="" aria-label={`Abrir ${name}`}>
        {tab.image ? <img src={tab.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => event.currentTarget.remove()} /> : null}
        <span className="tab-shot-name">{name}</span>
      </a>
      {tab.category ? (
        <label className="tab-shot-cat">
          <i />
          <select data-tab-category="" aria-label="Categoría" value={tab.category} onChange={(event) => onCategory(tab.id, event.target.value)}>
            {categoryOptions.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="tab-shot-actions">
        <a className="tab-action" href={tab.url} target="_blank" rel="noopener" title="Abrir" aria-label="Abrir">
          <OpenIcon />
        </a>
        <button type="button" className="tab-action" title="Copiar el link" aria-label="Copiar el link" onClick={() => void navigator.clipboard?.writeText(tab.url)}>
          <CopyIcon />
        </button>
        <button type="button" className="tab-action" data-tab-delete="" title="Quitar" aria-label="Quitar" onClick={() => onDelete(tab.id)}>
          <TrashIcon />
        </button>
      </div>
      <div className="tab-gbody">
        <div className="tab-ghead">
          <span className="tab-fav">
            {tab.favicon ? <img src={tab.favicon} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => event.currentTarget.remove()} /> : null}
            <b>{name.trim()[0]?.toUpperCase() ?? "?"}</b>
          </span>
          <a className="tab-title" href={tab.url} target="_blank" rel="noopener" title={tab.title}>
            {tab.title || tab.url}
          </a>
        </div>
        {isBusy ? (
          <p className="tab-why is-busy">
            <SparkIcon />
            <span>{tab.state === "leyendo" ? "Leyendo la página…" : "Pensando para qué la guardaste…"}</span>
          </p>
        ) : tab.purpose ? (
          <p className="tab-why">{tab.purpose}</p>
        ) : null}
        <div className="tab-gfoot">
          {(tab.tags ?? []).slice(0, TAGS_SHOWN).map((tag) => (
            <button key={tag} type="button" className="tab-tag" data-tab-tag={tag} onClick={() => onTag(tag)}>
              #{tag}
            </button>
          ))}
          <span className="tab-host">{hostOf(tab.url)}</span>
        </div>
      </div>
    </article>
  );
});
