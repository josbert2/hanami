import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ClipboardEvent, type KeyboardEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { readTabLinks } from "@legacy-ui/tab-url.js";
import { apiRequest } from "@/api/client";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { useLiveEvent } from "@/live/use-live-event";
import { TabCard } from "./tab-card";
import { CATEGORY_COLORS, FLASH_MS, TABS_QUERY_KEY, TAG_ROWS_SHOWN } from "./tabs-constants";
import { SearchIcon } from "./tabs-icons";
import type { CheckMessage, CheckTone, SavedTab, SaveOutcome, SaveTabsResult, SortedLinks, TabsFilter, TabsResponse } from "./tabs-types";
import { categoryList } from "./utils/category-list";
import { countBy } from "./utils/count-by";
import { plural } from "./utils/plural";
import { shortUrl } from "./utils/short-url";
import { patchTabCategory } from "./utils/patch-tab-category";
import { sortLinks } from "./utils/sort-links";

interface CategoryVariables {
  id: string;
  category: string;
}

const EMPTY_FILTER: TabsFilter = { category: null, tag: null, query: "" };
const EMPTY_RESPONSE: TabsResponse = { tabs: [], categories: [] };

const tabsQuery = queryOptions({ queryKey: TABS_QUERY_KEY, queryFn: ({ signal }) => apiRequest<TabsResponse>("/tabs", { signal }) });

const matchesFilter = (tab: SavedTab, filter: TabsFilter) => {
  if (filter.category && tab.category !== filter.category) return false;
  if (filter.tag && !(tab.tags ?? []).includes(filter.tag)) return false;
  if (!filter.query) return true;
  const haystack = [tab.title, tab.url, tab.description, tab.purpose, tab.category, ...(tab.tags ?? [])].join(" ").toLowerCase();
  return filter.query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
};

const joinParts = (parts: ReactNode[]) => parts.flatMap((part, index) => (index ? [" · ", part] : [part]));

const summary = ({ fresh, duplicates, invalid }: SortedLinks) =>
  joinParts(
    [
      fresh.length ? plural(fresh.length, "nuevo", "nuevos") : null,
      duplicates.length ? plural(duplicates.length, "ya guardado", "ya guardados") : null,
      invalid.length ? (
        <span key="bad" className="is-bad">
          {plural(invalid.length, "no válido", "no válidos")}
        </span>
      ) : null,
    ].filter(Boolean),
  );

// Pestañas guardadas: categories on the side, one box that searches or saves the URLs you paste, and each tab with its
// favicon, title, link and what Claude says it is for. Opening one reopens it in a new tab.
export const TabsView = () => {
  const queryClient = useQueryClient();
  const { data = EMPTY_RESPONSE } = useQuery(tabsQuery);
  const tabs = data.tabs;
  const categories = data.categories ?? [];
  const [filter, setFilter] = useState<TabsFilter>(EMPTY_FILTER);
  const [searchText, setSearchText] = useState("");
  const [check, setCheck] = useState<CheckMessage | null>(null);
  const [isManyOpen, setManyOpen] = useState(false);
  const [manyText, setManyText] = useState("");
  const [flashId, setFlashId] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const manyAreaRef = useRef<HTMLTextAreaElement>(null);

  const reload = useCallback(() => queryClient.invalidateQueries({ queryKey: TABS_QUERY_KEY }), [queryClient]);
  useLiveEvent("tabs", () => void reload());

  const saveMutation = useMutation({ mutationFn: (urls: string[]) => apiRequest<SaveTabsResult>("/tabs", { method: "POST", body: { urls } }) });
  const { mutateAsync: patchCategory } = useMutation({ mutationFn: ({ id, category }: CategoryVariables) => patchTabCategory(id, category) });
  const { mutate: removeTab } = useMutation({ mutationFn: (id: string) => apiRequest<unknown>(`/tabs/${id}`, { method: "DELETE" }) });

  const knownCategories = categoryList(categories, tabs);
  const colorOf = (category: string | undefined) => CATEGORY_COLORS[Math.max(0, knownCategories.indexOf(category ?? "")) % CATEGORY_COLORS.length] ?? "";

  const showCheck = (tone: CheckTone, content: ReactNode) => setCheck({ tone, content });

  const previewCheck = (text: string) => {
    const links = sortLinks(text, tabs);
    if (!links.total) return showCheck("", null);
    if (links.total === 1) {
      const [bad] = links.invalid;
      if (bad)
        return showCheck(
          "bad",
          <>
            <span>{bad.reason}</span>
            <code>{bad.text}</code>
          </>,
        );
      const [duplicate] = links.duplicates;
      if (duplicate)
        return showCheck(
          "warn",
          <>
            <span>Ya la tienes guardada:</span>
            <code>{duplicate.tab.title || shortUrl(duplicate.tab.url)}</code>
            <button type="button" data-tabs-show={duplicate.tab.id} onClick={() => showSaved(duplicate.tab.id)}>
              Ver
            </button>
          </>,
        );
      return showCheck(
        "ok",
        <>
          <span>
            <kbd>Enter</kbd> para guardar
          </span>
          <code>{shortUrl(links.fresh[0]?.url ?? "")}</code>
        </>,
      );
    }
    const tone: CheckTone = links.fresh.length ? (links.invalid.length ? "warn" : "ok") : "bad";
    return showCheck(
      tone,
      <span>
        {plural(links.total, "link", "links")}: {summary(links)}
        {links.fresh.length ? (
          <>
            {" · "}
            <kbd>Enter</kbd> guarda los nuevos
          </>
        ) : null}
      </span>,
    );
  };

  const save = async (text: string): Promise<SaveOutcome> => {
    const links = sortLinks(text, tabs);
    if (!links.fresh.length) return { ...links, saved: 0, failed: false };
    try {
      const result = await saveMutation.mutateAsync(links.fresh.map((link) => link.url));
      const saved = result.created.length;
      if (saved) notify({ kind: "info", title: saved === 1 ? "Pestaña guardada" : `${saved} pestañas guardadas`, body: "La IA le pone para qué es y su categoría en unos segundos." });
      await reload();
      return { ...links, saved, failed: false, invalid: [...links.invalid, ...(result.invalid ?? [])] };
    } catch (error) {
      notify({ kind: "error", title: "No pude guardar", body: escapeHtml(error instanceof Error ? error.message : String(error)) });
      return { ...links, saved: 0, failed: true };
    }
  };

  const afterSave = (result: SaveOutcome) => {
    const leftover = result.invalid.map((link) => link.text).join(" ");
    const savedLinks = plural(result.saved, "link", "links");
    if (result.saved && result.invalid.length)
      showCheck("bad", <span>{`Guardé ${savedLinks}; ${result.invalid.length === 1 ? `este no: ${result.invalid[0]?.reason ?? ""}` : `estos ${result.invalid.length} no son válidos`}`}</span>);
    else if (result.saved && result.duplicates.length)
      showCheck("warn", <span>{`Guardé ${savedLinks}; ${plural(result.duplicates.length, "ya estaba", "ya estaban")} guardado${result.duplicates.length === 1 ? "" : "s"}`}</span>);
    else if (result.saved) showCheck("", null);
    return leftover;
  };

  const showSaved = (id: string) => {
    setSearchText("");
    showCheck("", null);
    setFilter(EMPTY_FILTER);
    setFlashId(id);
  };

  useEffect(() => {
    if (!flashId) return;
    sectionRef.current?.querySelector(`[data-tab="${CSS.escape(flashId)}"]`)?.scrollIntoView({ block: "nearest" });
    const timer = window.setTimeout(() => setFlashId(null), FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [flashId]);

  const onSearchChange = (text: string) => {
    setSearchText(text);
    setFilter((current) => ({ ...current, query: readTabLinks(text).length > 0 ? "" : text.trim() }));
    previewCheck(text);
  };

  const onSearchKeyDown = async (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const text = event.currentTarget.value;
    const links = sortLinks(text, tabs);
    if (!links.total) return;
    if (!links.fresh.length) return previewCheck(text);
    const result = await save(text);
    if (result.failed) return;
    setSearchText(afterSave(result));
    setFilter((current) => ({ ...current, query: "" }));
  };

  const onSearchPaste = async (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData?.getData("text") ?? "";
    const links = sortLinks(text, tabs);
    if (!links.total) return;
    event.preventDefault();
    if (!links.fresh.length) {
      setSearchText(text.trim());
      setFilter((current) => ({ ...current, query: "" }));
      return previewCheck(text);
    }
    const result = await save(text);
    if (!result.failed) setSearchText(afterSave(result));
  };

  const manyLinks = sortLinks(manyText, tabs);
  const firstInvalid = manyLinks.invalid[0];

  const toggleMany = () => {
    setManyOpen((current) => !current);
    if (!isManyOpen) requestAnimationFrame(() => manyAreaRef.current?.focus());
  };

  const saveMany = async () => {
    const result = await save(manyText);
    if (result.failed) return;
    const leftover = result.invalid.map((link) => link.text).join("\n");
    setManyText(leftover);
    if (!leftover) setManyOpen(false);
  };

  const pickTag = useCallback((tag: string) => setFilter((current) => ({ ...current, tag: current.tag === tag ? null : tag, category: null })), []);

  const deleteTab = useCallback(
    (id: string) => {
      queryClient.setQueryData<TabsResponse>(TABS_QUERY_KEY, (current) => (current ? { ...current, tabs: current.tabs.filter((tab) => tab.id !== id) } : current));
      removeTab(id);
    },
    [removeTab, queryClient],
  );

  const changeCategory = useCallback(
    (id: string, category: string) => {
      void patchCategory({ id, category })
        .catch(() => {})
        .then(reload);
    },
    [patchCategory, reload],
  );

  const visible = tabs.filter((tab) => matchesFilter(tab, filter));
  const categoryRows = countBy(tabs, (tab) => tab.category);
  const tagRows = countBy(tabs, (tab) => tab.tags ?? []).slice(0, TAG_ROWS_SHOWN);
  const isCheckHidden = !check || (check.tone === "" && !check.content);

  return (
    <section className="tabs-view" id="tabs-view" ref={sectionRef}>
      <header className="tabs-header">
        <div>
          <h1>Pestañas guardadas</h1>
          <p>Cierra pestañas de Chrome sin perderlas: pega su link y Claude te dice para qué la guardaste.</p>
        </div>
      </header>
      <div className="tabs-cols">
        <nav className="tabs-side" aria-label="Categorías">
          <span className="tabs-side-head">Pestañas</span>
          <button type="button" className="tabs-side-item" data-tabs-category="" aria-current={!filter.category && !filter.tag} onClick={() => setFilter((current) => ({ ...current, category: null, tag: null }))}>
            Todas<em>{tabs.length}</em>
          </button>
          {categoryRows.map(([category, count]) => (
            <button key={category} type="button" className="tabs-side-item" data-tabs-category={category} aria-current={filter.category === category} onClick={() => setFilter((current) => ({ ...current, category, tag: null }))}>
              <i style={{ background: colorOf(category) }} />
              {category}
              <em>{count}</em>
            </button>
          ))}
          {tagRows.length ? (
            <>
              <span className="tabs-side-head">Etiquetas</span>
              {tagRows.map(([tag, count]) => (
                <button key={tag} type="button" className="tabs-side-item" data-tabs-tag={tag} aria-current={filter.tag === tag} onClick={() => pickTag(tag)}>
                  {tag}
                  <em>{count}</em>
                </button>
              ))}
            </>
          ) : null}
        </nav>
        <div className="tabs-main">
          <div className="tabs-input-row">
            <label className="tabs-input">
              <SearchIcon />
              <input
                data-tabs-input=""
                placeholder="Buscar o pegar una URL…"
                autoComplete="off"
                spellCheck={false}
                aria-describedby="tabs-check"
                aria-invalid={check ? check.tone === "bad" : undefined}
                value={searchText}
                onChange={(event) => onSearchChange(event.target.value)}
                onKeyDown={(event) => void onSearchKeyDown(event)}
                onPaste={(event) => void onSearchPaste(event)}
              />
            </label>
            <button type="button" className="tabs-many-toggle" data-tabs-many="" onClick={toggleMany}>
              Pegar varias
            </button>
          </div>
          <p className="tabs-check" id="tabs-check" data-tabs-check="" aria-live="polite" hidden={isCheckHidden} data-tone={check?.tone}>
            {isCheckHidden ? null : (
              <>
                <i />
                {check?.content}
              </>
            )}
          </p>
          <div className="tabs-many" hidden={!isManyOpen}>
            <textarea ref={manyAreaRef} placeholder="Un link por línea (o todos juntos, como los copies)" aria-describedby="tabs-many-count" value={manyText} onChange={(event) => setManyText(event.target.value)} />
            <div className="tabs-many-foot">
              <span className="tabs-many-count" id="tabs-many-count" data-tabs-many-count="" aria-live="polite">
                {manyLinks.total ? (
                  <>
                    {summary(manyLinks)}
                    {firstInvalid ? (
                      <>
                        {" "}
                        <span className="is-bad">{`— ${firstInvalid.reason}: ${firstInvalid.text}`}</span>
                      </>
                    ) : null}
                  </>
                ) : null}
              </span>
              <button type="button" className="primary" data-tabs-many-save="" disabled={!manyLinks.fresh.length} onClick={() => void saveMany()}>
                {isManyOpen ? (manyLinks.fresh.length > 1 ? `Guardar ${manyLinks.fresh.length}` : "Guardar") : "Guardar todas"}
              </button>
            </div>
          </div>
          <div className="tabs-list">
            {visible.length ? (
              visible.map((tab) => (
                <TabCard
                  key={tab.id}
                  tab={tab}
                  categoryColor={colorOf(tab.category)}
                  categoryOptions={knownCategories}
                  isFlashing={tab.id === flashId}
                  onTag={pickTag}
                  onDelete={deleteTab}
                  onCategory={changeCategory}
                />
              ))
            ) : tabs.length ? (
              <p className="tabs-none">Nada coincide con «{filter.query || filter.tag || filter.category || ""}».</p>
            ) : (
              <div className="tabs-empty">
                <article className="tab-card is-ghost">
                  <span className="tab-fav" />
                  <div className="tab-body">
                    <span className="ghost-line" style={{ width: "46%" }} />
                    <span className="ghost-line" style={{ width: "70%" }} />
                  </div>
                </article>
                <article className="tab-card is-ghost">
                  <span className="tab-fav" />
                  <div className="tab-body">
                    <span className="ghost-line" style={{ width: "38%" }} />
                    <span className="ghost-line" style={{ width: "60%" }} />
                  </div>
                </article>
                <p className="tabs-empty-hint">Pega arriba el link de una pestaña que tengas abierta, o varias de una, y ciérralas en Chrome: quedan acá con para qué las guardaste.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
