import { useMemo, useState, type ReactNode } from "react";
import { dayKey, dayLabel, timeLabel } from "./time";
import { MODE_FILTERS, MODE_LABELS } from "./constants";
import { SegIndicator } from "./SegIndicator";
import type { MockupItem } from "./types";

interface MockupHistoryProps {
  mockups: MockupItem[];
  currentWorkspaceId: string;
  selectedId: string | null;
  onSelect: (mockupId: string) => void;
  isLoading: boolean;
  onNew: () => void;
  archived: MockupItem[];
  renderMenu: (mockup: MockupItem) => ReactNode;
}

const OTHER = "__otros__";

// The history: every mockup filed under its workspace (the open one first, the others folded), then by day, newest
// first. A search and a filter by kind narrow all of it.
export const History = ({ mockups: activeMockups, archived, renderMenu, currentWorkspaceId, selectedId, onSelect, isLoading, onNew }: MockupHistoryProps) => {
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState("all");
  const [isArchive, setIsArchive] = useState(false);
  const mockups = isArchive ? archived : activeMockups;
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const groups = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const shown = mockups.filter((mockup) => (mode === "all" || mockup.mode === mode) && (!needle || `${mockup.request} ${mockup.category ?? ""} ${mockup.id}`.toLowerCase().includes(needle)));
    const byWorkspace = new Map<string, { id: string; name: string; items: MockupItem[] }>();
    for (const mockup of shown) {
      const id = mockup.workspaceId ?? OTHER;
      const group = byWorkspace.get(id) ?? { id, name: mockup.workspaceName ?? "Sin workspace", items: [] };
      group.items.push(mockup);
      byWorkspace.set(id, group);
    }
    return [...byWorkspace.values()].sort((first, second) => Number(second.id === currentWorkspaceId) - Number(first.id === currentWorkspaceId) || Number(first.id === OTHER) - Number(second.id === OTHER) || second.items.length - first.items.length);
  }, [mockups, search, mode, currentWorkspaceId]);

  const isOpen = (groupId: string) => openGroups[groupId] ?? (groupId === currentWorkspaceId || groups.length === 1 || Boolean(search.trim()));

  return (
    <aside className="mk-history" aria-label="Historial de mockups">
      <div className="mk-history-head">
        <h2>{isArchive ? "Archivados" : "Mockups"}</h2>
        <span className="mk-count">{mockups.length}</span>
        <button type="button" className="mk-archive-toggle" aria-pressed={isArchive} onClick={() => setIsArchive((value) => !value)}>
          {isArchive ? "Volver" : `Archivados${archived.length ? ` · ${archived.length}` : ""}`}
        </button>
        <button type="button" className="mk-new-button" onClick={onNew}>
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Nuevo
        </button>
      </div>
      <label className="mk-search">
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input value={search} placeholder="Buscar en el historial" onChange={(event) => setSearch(event.target.value)} />
      </label>
      <div className="mk-modes" role="radiogroup" aria-label="Tipo de mockup">
        <SegIndicator />
        {MODE_FILTERS.map((option) => (
          <button key={option.id} type="button" role="radio" aria-checked={mode === option.id} onClick={() => setMode(option.id)}>
            {option.label}
          </button>
        ))}
      </div>
      <div className="mk-history-list">
        {isLoading ? (
          Array.from({ length: 6 }, (_, index) => <div key={index} className="mk-history-ghost" />)
        ) : groups.length ? (
          groups.map((group) => {
            const days: { key: string; label: string; items: MockupItem[] }[] = [];
            for (const item of group.items) {
              const key = dayKey(item.createdAt);
              const day = days.find((candidate) => candidate.key === key);
              if (day) day.items.push(item);
              else days.push({ key, label: dayLabel(item.createdAt), items: [item] });
            }
            const open = isOpen(group.id);
            return (
              <section key={group.id} className="mk-ws" data-current={group.id === currentWorkspaceId || undefined}>
                <button type="button" className="mk-ws-head" aria-expanded={open} onClick={() => setOpenGroups((current) => ({ ...current, [group.id]: !open }))}>
                  <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                  <span>{group.name}</span>
                  {group.id === currentWorkspaceId ? <em>este</em> : null}
                  <b>{group.items.length}</b>
                </button>
                {open
                  ? days.map((day) => (
                      <div key={day.key} className="mk-day">
                        <h3>{day.label}</h3>
                        {day.items.map((item) => (
                          <div key={item.id} className="mk-item-row">
                          <button type="button" className="mk-item" aria-current={item.id === selectedId || undefined} onClick={() => onSelect(item.id)}>
                            <span className="mk-item-mode" data-mode={item.mode}>
                              {MODE_LABELS[item.mode] ?? item.mode}
                            </span>
                            <span className="mk-item-title">{item.request}</span>
                            <span className="mk-item-meta">
                              {item.category ? `${item.category} · ` : ""}
                              {timeLabel(item.createdAt)}
                            </span>
                          </button>
                          {renderMenu(item)}
                          </div>
                        ))}
                      </div>
                    ))
                  : null}
              </section>
            );
          })
        ) : (
          <p className="mk-history-empty">{mockups.length ? "Nada coincide con la búsqueda." : isArchive ? "No hay mockups archivados. Archívalos desde su menú «⋯»." : "Todavía no hay mockups. Pídele uno a Mochi con /mockup."}</p>
        )}
      </div>
    </aside>
  );
};
