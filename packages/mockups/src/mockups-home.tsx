import { useEffect, useState, type ReactNode } from "react";
import GradientASCII, { type GradientASCIIProps } from "./vendor/GradientASCII";
import { MODE_LABELS } from "./constants";
import { PlusIcon } from "./icons";
import { MochiAvatar } from "./mochi-avatar";
import { MockupThumb } from "./mockup-thumb";
import { relativeTime } from "./time";
import type { MockupItem, Workspace } from "./types";
import { WorkspaceIcon } from "./workspace-icon";

const PER_WORKSPACE = 4;
const LOOSE_ID = "__sin-workspace__";

// The same glyph gradient as Workspaces' Inicio (Ajustes → Inicio), read from its synced preferences so both match.
const useWelcomeGlyphs = () => {
  const [options, setOptions] = useState<GradientASCIIProps | null>(null);
  useEffect(() => {
    let isLive = true;
    fetch("/api/prefs?synced")
      .then((response) => response.json())
      .then((prefs: Record<string, unknown>) => {
        const raw = prefs["lens-ws-appearance"];
        const appearance = (typeof raw === "string" ? JSON.parse(raw) : raw) as Record<string, string> | undefined;
        const saved = appearance?.welcomeAscii ? (JSON.parse(appearance.welcomeAscii) as GradientASCIIProps) : {};
        if (isLive) setOptions({ ...saved, lightMode: false });
      })
      .catch(() => isLive && setOptions({}));
    return () => {
      isLive = false;
    };
  }, []);
  return options;
};

interface HomeProps {
  mockups: MockupItem[];
  workspaces: Workspace[];
  isLoading: boolean;
  onOpen: (mockup: MockupItem) => void;
  onNew: (workspaceId: string | null) => void;
  onAll: (workspaceId: string | null) => void;
  renderMenu: (mockup: MockupItem) => ReactNode;
}

// Lens Mockups' Inicio: the glyph field behind, and the latest mockups of each workspace on glass, newest first.
export const MockupsHome = ({ mockups, workspaces, isLoading, onOpen, onNew, onAll, renderMenu }: HomeProps) => {
  const glyphs = useWelcomeGlyphs();
  const groups = new Map<string, MockupItem[]>();
  for (const mockup of [...mockups].sort((first, second) => (second.updatedAt ?? second.createdAt) - (first.updatedAt ?? first.createdAt))) {
    const key = mockup.workspaceId && workspaces.some((workspace) => workspace.id === mockup.workspaceId) ? mockup.workspaceId : LOOSE_ID;
    groups.set(key, [...(groups.get(key) ?? []), mockup]);
  }
  const rows = [...groups.entries()].map(([id, items]) => ({ id, items, name: id === LOOSE_ID ? "Sin workspace" : (workspaces.find((workspace) => workspace.id === id)?.name ?? "") }));
  const latest = rows[0]?.items[0];

  return (
    <section className="home" aria-label="Inicio">
      {glyphs ? <GradientASCII {...glyphs} className="home-glyphs" /> : null}
      <div className="home-scroll">
        <header className="home-hero">
          <div className="home-stage">
            <span className="home-glow" aria-hidden="true" />
            <MochiAvatar state="idle" size={160} />
          </div>
          <h2>
            ¿Qué <em>diseñamos</em> hoy?
          </h2>
          <p>
            {mockups.length} mockups en {rows.length} {rows.length === 1 ? "workspace" : "workspaces"}
            {latest ? ` · el último ${relativeTime(latest.updatedAt ?? latest.createdAt)}` : ""}
          </p>
          <button type="button" className="btn primary" aria-keyshortcuts="N" onClick={() => onNew(null)}>
            <PlusIcon />
            Nuevo mockup
            <kbd className="kbd">N</kbd>
          </button>
        </header>

        {isLoading ? <p className="home-note">Cargando mockups…</p> : null}
        {!isLoading && !rows.length ? <p className="home-note">Aún no hay mockups. Pide el primero y aparece aquí.</p> : null}

        {rows.map((row) => (
          <section key={row.id} className="home-row" aria-label={row.name}>
            <div className="home-row-head">
              <WorkspaceIcon workspaceId={row.id === LOOSE_ID ? null : row.id} size="small" />
              <b>{row.name}</b>
              <span>{row.items.length}</span>
              <span className="home-row-gap" />
              {row.id !== LOOSE_ID ? (
                <button type="button" className="home-link" onClick={() => onNew(row.id)}>
                  <PlusIcon size={13} />
                  Nuevo
                </button>
              ) : null}
              <button type="button" className="home-link" onClick={() => onAll(row.id === LOOSE_ID ? null : row.id)}>
                Ver todos
              </button>
            </div>
            <div className="home-cards">
              {row.items.slice(0, PER_WORKSPACE).map((item) => (
                <div key={item.id} className="home-card-wrap">
                <button type="button" className="home-card" onClick={() => onOpen(item)}>
                  <MockupThumb mockupId={item.id} hasCapture={item.hasCapture} />
                  <span className="home-card-text">
                    <span className="home-card-title">{item.request}</span>
                    <span className="home-card-meta">
                      {MODE_LABELS[item.mode] ?? item.mode} · {relativeTime(item.updatedAt ?? item.createdAt)}
                    </span>
                  </span>
                </button>
                {renderMenu(item)}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
};
