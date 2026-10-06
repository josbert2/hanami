import { memo } from "react";
import { OpenIcon, SparkIcon, TrashIcon } from "./tabs-icons";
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

export const TabCard = memo(({ tab, categoryColor, categoryOptions, isFlashing, onTag, onDelete, onCategory }: TabCardProps) => {
  const isBusy = tab.state === "leyendo" || tab.state === "pensando";
  const className = ["tab-card", isBusy && "is-busy", isFlashing && "is-flash"].filter(Boolean).join(" ");
  return (
    <article className={className} data-tab={tab.id}>
      <span className="tab-fav" style={{ "--cat": categoryColor }}>
        {tab.favicon ? <img src={tab.favicon} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
        <b>{(tab.title || tab.url).trim()[0]?.toUpperCase() ?? "?"}</b>
      </span>
      <div className="tab-body">
        <a className="tab-title" href={tab.url} target="_blank" rel="noopener" data-tab-open="">
          {tab.title || tab.url}
        </a>
        <span className="tab-url">{tab.url.replace(/^https?:\/\/(www\.)?/, "")}</span>
        {tab.description ? <p className="tab-desc">{tab.description}</p> : null}
        {isBusy ? (
          <p className="tab-why is-busy">
            <SparkIcon />
            <span>{tab.state === "leyendo" ? "Leyendo la página…" : "Pensando para qué la guardaste…"}</span>
          </p>
        ) : tab.purpose ? (
          <p className="tab-why">
            <SparkIcon />
            <span>{tab.purpose}</span>
          </p>
        ) : null}
        <div className="tab-tags">
          {tab.category ? (
            <label className="tab-cat" style={{ "--cat": categoryColor }}>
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
          {(tab.tags ?? []).map((tag) => (
            <button key={tag} type="button" className="tab-tag" data-tab-tag={tag} onClick={() => onTag(tag)}>
              {tag}
            </button>
          ))}
        </div>
      </div>
      <div className="tab-actions">
        <a className="tab-action" href={tab.url} target="_blank" rel="noopener" title="Abrir" aria-label="Abrir">
          <OpenIcon />
        </a>
        <button type="button" className="tab-action" data-tab-delete="" title="Quitar" aria-label="Quitar" onClick={() => onDelete(tab.id)}>
          <TrashIcon />
        </button>
      </div>
    </article>
  );
});
