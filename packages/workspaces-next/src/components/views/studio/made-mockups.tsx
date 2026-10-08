import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import { notify } from "@/components/notify/notify";
import { mockupsQuery } from "@/components/side-panel/side-panel-queries";
import type { Mockup } from "@/components/side-panel/side-panel-types";
import { escapeHtml } from "@/components/views/agents/utils/escape-html";
import { relativeTime } from "@/utils/relative-time";

const MODE_LABELS: Record<string, string> = { rediseno: "Rediseño", variantes: "Variantes", estados: "Estados", tamanos: "Tamaños" };
const THUMB_WIDTH = 1280;
const NO_CATEGORY = "Sin categoría";
const KEEP = "__keep__";

type MadeMockup = Mockup & { category?: string };

const categoryOf = (mockup: MadeMockup) => mockup.category || NO_CATEGORY;

// The mockups already made with /mockup (the lens's folder), by category: this project's or every one. Opening one
// brings it into the Estudio; selecting several assigns them to a workspace or a category.
export const MadeMockups = ({ workspaceId, onOpen, openingId }: { workspaceId: string; onOpen: (mockupId: string) => void; openingId: string | null }) => {
  const queryClient = useQueryClient();
  const mockups: MadeMockup[] = useQuery(mockupsQuery(workspaceId)).data ?? [];
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const [isAll, setIsAll] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [targetWorkspace, setTargetWorkspace] = useState(KEEP);
  const [targetCategory, setTargetCategory] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const own = mockups.filter((mockup) => mockup.workspaceId === workspaceId);
  const scoped = isAll || !own.length ? mockups : own;
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const mockup of scoped) counts.set(categoryOf(mockup), (counts.get(categoryOf(mockup)) ?? 0) + 1);
    return [...counts].sort(([first, firstCount], [second, secondCount]) => Number(first === NO_CATEGORY) - Number(second === NO_CATEGORY) || secondCount - firstCount || first.localeCompare(second));
  }, [scoped]);
  const shown = category ? scoped.filter((mockup) => categoryOf(mockup) === category) : scoped;
  const groups = categories.map(([name]) => ({ name, items: shown.filter((mockup) => categoryOf(mockup) === name) })).filter((group) => group.items.length);

  const toggle = (mockupId: string) => setSelected((current) => (current.includes(mockupId) ? current.filter((id) => id !== mockupId) : [...current, mockupId]));
  const apply = async () => {
    if (!selected.length || (targetWorkspace === KEEP && !targetCategory.trim())) return;
    setIsSaving(true);
    try {
      await apiRequest("/mockups", {
        method: "PATCH",
        body: { ids: selected, ...(targetWorkspace !== KEEP ? { workspaceId: targetWorkspace || null } : {}), ...(targetCategory.trim() ? { category: targetCategory.trim() } : {}) },
      });
      await queryClient.invalidateQueries({ queryKey: ["side-panel"] });
      setSelected([]);
      setTargetCategory("");
      setTargetWorkspace(KEEP);
    } catch (error) {
      notify({ kind: "error", title: "No se pudo ordenar los mockups", body: error instanceof Error ? escapeHtml(error.message) : "" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="sx-made">
      <div className="sx-seg" role="radiogroup" aria-label="Qué mockups">
        <button type="button" role="radio" aria-checked={!isAll && own.length > 0} disabled={!own.length} onClick={() => setIsAll(false)}>
          Este proyecto · {own.length}
        </button>
        <button type="button" role="radio" aria-checked={isAll || !own.length} onClick={() => setIsAll(true)}>
          Todos · {mockups.length}
        </button>
      </div>
      {categories.length > 1 && (
        <div className="sx-chips">
          <button type="button" className="sx-chip" aria-pressed={!category} onClick={() => setCategory(null)}>
            Todas
          </button>
          {categories.map(([name, count]) => (
            <button key={name} type="button" className="sx-chip" aria-pressed={category === name} onClick={() => setCategory(category === name ? null : name)}>
              {name} · {count}
            </button>
          ))}
        </div>
      )}

      {selected.length > 0 && (
        <div className="sx-organize">
          <div className="sx-row">
            <span className="sx-label">{selected.length} seleccionado{selected.length === 1 ? "" : "s"}</span>
            <span className="sx-spacer" />
            <button type="button" className="sx-link" onClick={() => setSelected([])}>
              Quitar selección
            </button>
          </div>
          <select className="sx-input" value={targetWorkspace} onChange={(event) => setTargetWorkspace(event.target.value)} aria-label="Asignar a workspace">
            <option value={KEEP}>Workspace: sin cambiar</option>
            <option value="">Automático (por carpeta o página)</option>
            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
          </select>
          <input className="sx-input" list="sx-categories" placeholder="Categoría (vacío: sin cambiar)" value={targetCategory} onChange={(event) => setTargetCategory(event.target.value)} />
          <datalist id="sx-categories">
            {categories.filter(([name]) => name !== NO_CATEGORY).map(([name]) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <button type="button" className="sx-button is-primary" disabled={isSaving || (targetWorkspace === KEEP && !targetCategory.trim())} onClick={() => void apply()}>
            Aplicar
          </button>
        </div>
      )}

      {!shown.length && <p className="sx-hint">Todavía no hay mockups hechos con /mockup.</p>}
      {groups.map((group) => (
        <section key={group.name} className="sx-made-group">
          <h2 className="sx-label">
            {group.name} · {group.items.length}
          </h2>
          <div className="sx-made-list">
            {group.items.map((mockup) => (
              <div key={mockup.id} className={`sx-made-card${selected.includes(mockup.id) ? " is-selected" : ""}`}>
                <label className="sx-made-check" title="Seleccionar">
                  <input type="checkbox" checked={selected.includes(mockup.id)} onChange={() => toggle(mockup.id)} />
                </label>
                <button type="button" className="sx-made-open" disabled={openingId === mockup.id} onClick={() => onOpen(mockup.id)} title="Abrir en el Estudio">
                  <span className="sx-made-thumb">
                    <iframe src={`/api/mockups/${mockup.id}`} loading="lazy" tabIndex={-1} title={mockup.request} style={{ width: THUMB_WIDTH }} />
                  </span>
                  <span className="sx-made-title">{mockup.request}</span>
                  <span className="sx-hint">
                    {MODE_LABELS[mockup.mode] ?? mockup.mode} · {relativeTime(mockup.createdAt)}
                    {isAll && mockup.workspaceName ? ` · ${mockup.workspaceName}` : ""}
                  </span>
                </button>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};
