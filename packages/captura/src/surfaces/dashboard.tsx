import { getCurrentWindow } from "@tauri-apps/api/window";
import { FolderInput, Maximize2, Minus, Search, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/api";
import { BaseSidebar } from "@/base/base-sidebar";
import { CaptureDetails } from "@/base/capture-details";
import { CaptureGrid } from "@/base/capture-grid";
import { SettingsView } from "@/base/settings-view";
import { useSettings } from "@/hooks/use-settings";
import { useTauriEvent } from "@/hooks/use-tauri-event";
import type { BaseView, CaptureRecord, Folder } from "@/types";
import { recordMatchesQuery } from "@/utils/record-matches-query";

const currentWindow = getCurrentWindow();

const VIEW_TITLES = { all: "Todo", screenshots: "Capturas", recordings: "Grabaciones", shared: "Compartidos", settings: "Ajustes" };

const recordsForView = (records: CaptureRecord[], view: BaseView) => {
  switch (view.kind) {
    case "screenshots":
      return records.filter((record) => record.kind !== "recording");
    case "recordings":
      return records.filter((record) => record.kind === "recording");
    case "shared":
      return records.filter((record) => record.shareUrl);
    case "folder":
      return records.filter((record) => record.folderId === view.id);
    case "tag":
      return records.filter((record) => record.tags.includes(view.tag) || record.aiTags.includes(view.tag));
    default:
      return records;
  }
};

export const Dashboard = () => {
  const { settings } = useSettings();
  const [records, setRecords] = useState<CaptureRecord[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [view, setView] = useState<BaseView>({ kind: "all" });
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [anchorId, setAnchorId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [shareViews, setShareViews] = useState<Map<string, number>>(new Map());
  const searchRef = useRef<HTMLInputElement>(null);

  const refresh = () => {
    void api.listLibrary().then(setRecords);
    void api.listFolders().then(setFolders);
  };

  useEffect(() => {
    refresh();
    void currentWindow.show().then(() => currentWindow.setFocus());
  }, []);
  useTauriEvent("library", refresh);

  useEffect(() => {
    if (view.kind !== "shared") return;
    api.listShares().then(
      (shares) => setShareViews(new Map(shares.map((share) => [share.slug, share.views]))),
      () => setShareViews(new Map()),
    );
  }, [view.kind, records]);

  const visibleRecords = useMemo(() => recordsForView(records, view).filter((record) => recordMatchesQuery(record, query)), [records, view, query]);
  const selectedRecords = records.filter((record) => selectedIds.has(record.id));
  const singleSelection = selectedRecords.length === 1 ? selectedRecords[0] : null;

  const select = (id: string, mode: "single" | "toggle" | "range") => {
    if (mode === "toggle") {
      const next = new Set(selectedIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      setSelectedIds(next);
    } else if (mode === "range" && anchorId) {
      const ids = visibleRecords.map((record) => record.id);
      const [from, to] = [ids.indexOf(anchorId), ids.indexOf(id)].sort((first, second) => first - second);
      setSelectedIds(new Set(ids.slice(from, to + 1)));
      return;
    } else {
      setSelectedIds(new Set([id]));
    }
    setAnchorId(id);
  };

  const deleteSelected = () => {
    for (const record of selectedRecords) void api.remove(record.id);
    setSelectedIds(new Set());
    setIsConfirmingDelete(false);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isTyping = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (isTyping) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
        event.preventDefault();
        setSelectedIds(new Set(visibleRecords.map((record) => record.id)));
      }
      if (event.key === "Escape") setSelectedIds(new Set());
      if (event.key === "Delete" && selectedIds.size) setIsConfirmingDelete(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const title = view.kind === "folder" ? (folders.find((folder) => folder.id === view.id)?.name ?? "Carpeta") : view.kind === "tag" ? `#${view.tag}` : VIEW_TITLES[view.kind];
  const isIntelligenceOn = Boolean(settings?.aiEnabled && settings.aiModel);

  return (
    <div className="flex h-full flex-col bg-[var(--surface-container)] text-[var(--text-default)]">
      <header data-tauri-drag-region className="flex h-12 shrink-0 items-center gap-3 border-b border-[var(--border-default)] bg-[var(--surface-menu)] pr-1 pl-4">
        <span data-tauri-drag-region className="text-headline font-semibold">
          Base
        </span>
        <label className="mx-auto flex h-8 w-full max-w-[420px] items-center gap-2 rounded-medium bg-[var(--surface-stack)] px-2.5 text-[var(--text-subtext)] [&>svg]:size-4">
          <Search />
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === "Escape" && setQuery("")}
            placeholder="Buscar en títulos, notas, etiquetas y texto de las capturas"
            className="w-full bg-transparent text-body text-[var(--text-default)] outline-none"
          />
          <kbd className="text-caption">Ctrl K</kbd>
        </label>
        <div className="flex items-center">
          {[
            { label: "Minimizar", icon: <Minus />, action: () => void currentWindow.minimize() },
            { label: "Maximizar", icon: <Maximize2 />, action: () => void currentWindow.toggleMaximize() },
            { label: "Cerrar", icon: <X />, action: () => void currentWindow.close() },
          ].map((control) => (
            <button key={control.label} type="button" title={control.label} onClick={control.action} className="grid size-8 place-items-center rounded-medium text-[var(--text-subtext)] hover:bg-[var(--surface-stack)] [&>svg]:size-4">
              {control.icon}
            </button>
          ))}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <BaseSidebar
          view={view}
          records={records}
          folders={folders}
          onViewChange={(nextView) => {
            setView(nextView);
            setSelectedIds(new Set());
          }}
        />
        {view.kind === "settings" ? (
          <SettingsView />
        ) : (
          <main className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-12 shrink-0 items-center gap-3 px-5">
              <h1 className="text-title3 font-semibold">{title}</h1>
              <span className="text-callout text-[var(--text-subtext)] tabular-nums">{visibleRecords.length}</span>
              {selectedIds.size > 1 && (
                <div className="ml-auto flex items-center gap-2">
                  <span className="text-callout text-[var(--text-subtext)]">{selectedIds.size} seleccionadas</span>
                  <label className="flex h-8 items-center gap-1.5 rounded-medium bg-[var(--surface-stack)] px-2 text-callout [&>svg]:size-4">
                    <FolderInput />
                    <select value="" onChange={(event) => void api.moveCaptures([...selectedIds], event.target.value === "none" ? null : event.target.value)} className="bg-transparent outline-none">
                      <option value="" disabled>
                        Mover a…
                      </option>
                      <option value="none">Sin carpeta</option>
                      {folders.map((folder) => (
                        <option key={folder.id} value={folder.id}>
                          {folder.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => (isConfirmingDelete ? deleteSelected() : setIsConfirmingDelete(true))}
                    onMouseLeave={() => setIsConfirmingDelete(false)}
                    className="flex h-8 items-center gap-1.5 rounded-medium px-2.5 text-callout text-red-500 hover:bg-red-500/10 [&>svg]:size-4"
                  >
                    <Trash2 />
                    {isConfirmingDelete ? "¿Eliminar todas?" : "Eliminar"}
                  </button>
                </div>
              )}
            </div>
            <CaptureGrid
              records={visibleRecords}
              selectedIds={selectedIds}
              hoveredId={hoveredId}
              query={query}
              onHover={setHoveredId}
              onSelect={select}
              onOpen={(record) => void api.openEditor(record.id)}
              shareViews={view.kind === "shared" ? shareViews : undefined}
            />
          </main>
        )}
        {singleSelection && view.kind !== "settings" && (
          <CaptureDetails key={singleSelection.id} record={singleSelection} folders={folders} isIntelligenceOn={isIntelligenceOn} onClose={() => setSelectedIds(new Set())} />
        )}
      </div>

      {isConfirmingDelete && selectedIds.size === 1 && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40">
          <div className="w-[360px] rounded-xxlarge border border-[var(--border-default)] bg-[var(--surface-menu)] p-5 shadow-xl">
            <h2 className="text-title3 font-semibold">¿Eliminar la captura?</h2>
            <p className="mt-1 text-body text-[var(--text-subtext)]">Se borra el archivo. No se puede deshacer.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setIsConfirmingDelete(false)} className="h-8 rounded-medium px-3 text-body hover:bg-[var(--surface-stack)]">
                Cancelar
              </button>
              <button type="button" onClick={deleteSelected} className="h-8 rounded-medium bg-red-500 px-4 text-body font-semibold text-white hover:bg-red-400">
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
