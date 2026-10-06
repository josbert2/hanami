import { useQuery } from "@tanstack/react-query";
import { Fragment, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { workspacesQuery } from "@/api/queries";
import { FOLDER_TAGS_SHOWN, SUGGESTIONS_SHOWN } from "./dialogs-constants";
import { suggestionsQuery } from "./dialogs-queries";
import type { BrowseListing } from "./dialogs-types";
import { FolderIcon } from "./dialog-icons";

interface FolderBrowserProps {
  listing: BrowseListing;
  onBrowse: (path: string) => void;
}

const crumbsOf = (listing: BrowseListing) => {
  const isUnderHome = listing.path.startsWith(listing.home);
  const parts = (isUnderHome ? listing.path.slice(listing.home.length) : listing.path).split("/").filter(Boolean);
  const base = isUnderHome ? listing.home : "";
  return { base, parts: parts.map((part, index) => ({ part, path: `${base}/${parts.slice(0, index + 1).join("/")}`, isHere: index === parts.length - 1 })) };
};

// Folder picker: your Claude projects on top, a clickable path, a filter, and each folder with its icon and what
// it is (Git, Node, Laravel…, or already a workspace). Click enters it (and picks it); arrows and Enter work too.
export const FolderBrowser = ({ listing, onBrowse }: FolderBrowserProps) => {
  const workspaces = useQuery(workspacesQuery);
  const suggestions = useQuery(suggestionsQuery);
  const [filter, setFilter] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const filterRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFilter("");
    setActiveIndex(0);
    filterRef.current?.focus();
  }, [listing]);

  const shown = listing.folders.filter((folder) => !filter || folder.name.toLowerCase().includes(filter.toLowerCase()));
  const active = Math.min(activeIndex, Math.max(0, shown.length - 1));

  useEffect(() => {
    listRef.current?.querySelector('.fb-row[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active, listing]);

  const picks = (suggestions.data ?? []).filter((project) => !(workspaces.data ?? []).some((workspace) => workspace.path === project.path)).slice(0, SUGGESTIONS_SHOWN);
  const { base, parts } = crumbsOf(listing);

  const onFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (shown.length) setActiveIndex((active + (event.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const folder = shown[active];
      if (folder) onBrowse(`${listing.path}/${folder.name}`);
    } else if (event.key === "Backspace" && !filter) {
      event.preventDefault();
      onBrowse(listing.parent);
    }
  };

  return (
    <>
      {picks.length ? (
        <div className="fb-picks">
          <span className="fb-picks-title">Tus proyectos con Claude</span>
          <div className="fb-picks-row">
            {picks.map((project) => (
              <button key={project.path} type="button" className="fb-pick" data-browse={project.path} title={project.displayPath} onClick={() => onBrowse(project.path)}>
                <FolderIcon />
                <span>{project.name}</span>
                {project.sessions ? (
                  <small>
                    {project.sessions} {project.sessions === 1 ? "sesión" : "sesiones"}
                  </small>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="fb-bar">
        <button type="button" className="fb-up" data-browse={listing.parent} aria-label="Subir una carpeta" title="Subir" onClick={() => onBrowse(listing.parent)}>
          <svg viewBox="0 0 24 24">
            <path d="M12 19V5M5 12l7-7 7 7"></path>
          </svg>
        </button>
        <div className="fb-crumbs">
          <button type="button" className="fb-crumb" data-browse={base || "/"} onClick={() => onBrowse(base || "/")}>
            {base ? "~" : "/"}
          </button>
          {parts.map((crumb) => (
            <Fragment key={crumb.path}>
              <span className="fb-sep">/</span>
              <button type="button" className={crumb.isHere ? "fb-crumb is-here" : "fb-crumb"} data-browse={crumb.path} onClick={() => onBrowse(crumb.path)}>
                {crumb.part}
              </button>
            </Fragment>
          ))}
        </div>
        {listing.isProject ? <span className="fb-here-tag">Proyecto</span> : null}
      </div>
      <input
        ref={filterRef}
        className="fb-filter"
        type="text"
        placeholder="Filtrar carpetas…"
        value={filter}
        aria-label="Filtrar carpetas"
        autoComplete="off"
        onChange={(event) => {
          setFilter(event.target.value);
          setActiveIndex(0);
        }}
        onKeyDown={onFilterKeyDown}
      />
      <div className="fb-list" role="listbox" ref={listRef}>
        {shown.length ? (
          shown.map((folder, index) => (
            <button
              key={folder.name}
              type="button"
              role="option"
              className={folder.tags.length ? "fb-row is-project" : "fb-row"}
              aria-selected={index === active}
              data-browse={`${listing.path}/${folder.name}`}
              onClick={() => onBrowse(`${listing.path}/${folder.name}`)}
            >
              <FolderIcon />
              <span className="fb-name">{folder.name}</span>
              <span className="fb-tags">
                {folder.isWorkspace ? <i className="is-ws">Ya es workspace</i> : null}
                {folder.tags.slice(0, FOLDER_TAGS_SHOWN).map((tag) => (
                  <i key={tag}>{tag}</i>
                ))}
              </span>
              <svg viewBox="0 0 24 24" className="fb-chevron" aria-hidden="true">
                <path d="m9 6 6 6-6 6"></path>
              </svg>
            </button>
          ))
        ) : (
          <p className="fb-empty">{filter ? "Ninguna carpeta con ese nombre." : "Esta carpeta no tiene subcarpetas."}</p>
        )}
      </div>
    </>
  );
};
