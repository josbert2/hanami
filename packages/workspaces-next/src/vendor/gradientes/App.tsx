// @ts-nocheck
import { useCallback, useEffect, useRef, useState } from 'react';
import { ExportModal } from './components/ExportModal';
import { Panel, type Tab } from './components/Panel';
import { Preview } from './components/Preview';
import { StopBar } from './components/StopBar';
import { defaultFlowRings } from './render/render';
import { evenStops } from './lib/color';
import { Gallery } from './components/Gallery';
import { MockupModal } from './components/MockupModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { Tour } from './components/Tour';
import { IconClose } from './components/ColorStops';
import { Palette } from './components/Palette';
import { WhatsNew } from './components/WhatsNew';
import { initialState, randomState } from './lib/presets';
import { readSharedState, shareUrl } from './lib/share';
import { query, themeElement } from './lib/dom';
import { DEFAULT_IMAGE, DEFAULT_POINTS, DEFAULT_TEXT, TYPES, pointsFor, type Frame, type GradientState, type Point } from './lib/types';

const DRAFT_KEY = 'gradientes:borrador';

const SAVED_KEY = 'gradientes:guardados';
const THEME_KEY = 'gradientes:tema';
type View = 'studio' | 'gallery' | 'palette' | 'saved' | 'news';
const VIEWS: { id: View; label: string }[] = [
  { id: 'studio', label: 'Estudio' },
  { id: 'gallery', label: 'Galería' },
  { id: 'palette', label: 'Paleta' },
  { id: 'saved', label: 'Guardados' },
  { id: 'news', label: 'Novedades' },
];

/** Completa un estado que viene de fuera (borrador, link o guardado) con lo que le falte. */
function normalize(s: GradientState | null): GradientState | null {
  if (!s || !TYPES[s.type] || !Array.isArray(s.colors) || s.colors.length < 2) return null;
  const def = TYPES[s.type];
  return {
    ...s,
    params: { ...def.defaults, ...s.params },
    points: pointsFor(s.colors.length, s.points),
    stops: Array.isArray(s.stops) && s.stops.length === s.colors.length - 1 ? s.stops : evenStops(s.colors.length),
    text: { ...DEFAULT_TEXT, ...s.text },
    image: { ...DEFAULT_IMAGE, ...s.image },
  };
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

let sharedRead = false;

const readDraft = () => normalize(readJson<GradientState | null>(DRAFT_KEY, null));

export default function App() {
  const [state, setState] = useState<GradientState>(initialState);
  // Si quedó un borrador, se ofrece retomarlo en vez de cargarlo solo.
  const [pendingDraft, setPendingDraft] = useState<GradientState | null>(readDraft);
  const [selected, setSelected] = useState(0);
  const [showTags, setShowTags] = useState(true);
  const [frame, setFrame] = useState<Frame>('fit');
  const [paused, setPaused] = useState(false);
  const [tab, setTab] = useState<Tab>('design');
  const [exporting, setExporting] = useState(false);
  const [view, setView] = useState<View>('studio');
  // Tema: claro por defecto, como el original; se recuerda entre visitas.
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (readJson<string>(THEME_KEY, 'light') === 'dark' ? 'dark' : 'light'));
  useEffect(() => {
    themeElement().dataset.theme = theme;
    writeJson(THEME_KEY, theme);
  }, [theme]);
  const [modal, setModal] = useState<'mockup' | 'keys' | 'tour' | null>(null);
  const [saved, setSaved] = useState<GradientState[]>(() => readJson<GradientState[]>(SAVED_KEY, []).map(normalize).filter((x): x is GradientState => !!x));
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef(0);
  const committed = useRef(state);
  const past = useRef<GradientState[]>([]);
  const future = useRef<GradientState[]>([]);
  const time = useRef(0);
  const [, bump] = useState(0);

  const push = (prev: GradientState) => {
    past.current = [...past.current.slice(-79), prev];
    future.current = [];
  };

  const change = useCallback((s: GradientState) => {
    push(committed.current);
    committed.current = s;
    setState(s);
  }, []);

  const commit = useCallback(() => {
    setState((s) => {
      if (s !== committed.current) { push(committed.current); committed.current = s; bump((n) => n + 1); }
      return s;
    });
  }, []);

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(committed.current);
    committed.current = prev;
    setState(prev);
  }, []);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(committed.current);
    committed.current = next;
    setState(next);
  }, []);

  const movePoint = useCallback((i: number, p: Point) => {
    setState((s) => {
      // En Flow, al arrastrar un anillo se fijan todos donde se ven.
      const base = s.type === 'FLOW' && !s.pinned ? defaultFlowRings(s.colors.length, s.params.scale ?? 50) : s.points;
      const clamp = (v: number) => Math.min(0.97, Math.max(0.03, v));
      const next: Point = s.type === 'FLOW' ? [clamp(p[0]), clamp(p[1])] : p;
      return { ...s, pinned: s.type === 'FLOW' ? true : s.pinned, points: base.map((q, j) => (j === i ? next : q)) };
    });
  }, []);

  const setParams = useCallback((patch: Record<string, number>) => {
    setState((s) => ({ ...s, params: { ...s.params, ...patch } }));
  }, []);

  const moveLayer = useCallback((layer: 'text' | 'image', x: number, y: number) => {
    setState((s) => ({ ...s, [layer]: { ...s[layer], x, y } }));
  }, []);

  const shuffle = () => change({ ...state, pinned: true, points: state.colors.map(() => [0.12 + Math.random() * 0.76, 0.14 + Math.random() * 0.72] as Point) });
  const resetPoints = () => change({ ...state, pinned: false, points: state.colors.map((_, i) => DEFAULT_POINTS[i % DEFAULT_POINTS.length]) });
  const onTime = useCallback((t: number) => { time.current = t; }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  // Guarda el borrador para retomarlo al volver (no mientras se ofrece restaurar el anterior).
  useEffect(() => {
    if (pendingDraft) return;
    const id = setTimeout(() => {
      if (!writeJson(DRAFT_KEY, state)) writeJson(DRAFT_KEY, { ...state, image: { ...state.image, src: null } });
    }, 400);
    return () => clearTimeout(id);
  }, [state, pendingDraft]);

  // Al primer cambio, el aviso de borrador desaparece.
  useEffect(() => {
    if (pendingDraft && past.current.length) setPendingDraft(null);
  }, [state, pendingDraft]);

  const restoreDraft = () => {
    if (!pendingDraft) return;
    const d = pendingDraft;
    setPendingDraft(null);
    change(d);
  };

  // Un link compartido (?g=…) reemplaza el borrador.
  useEffect(() => {
    if (sharedRead) return;
    sharedRead = true;
    readSharedState().then((shared) => {
      const s = normalize(shared);
      if (!s) return;
      setPendingDraft(null);
      change(s);
      history.replaceState(null, '', location.pathname);
      notify('Gradiente compartido cargado');
    });
  }, [change, notify]);

  const share = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(await shareUrl(committed.current));
      notify(committed.current.image.src ? 'Link copiado (la imagen no viaja en el link)' : 'Link copiado');
    } catch {
      notify('No se pudo copiar el link');
    }
  }, [notify]);

  const save = useCallback(() => {
    const entry = { ...committed.current, image: { ...committed.current.image, src: null } };
    setSaved((list) => {
      const next = [entry, ...list].slice(0, 60);
      writeJson(SAVED_KEY, next);
      return next;
    });
    notify(`“${entry.name}” guardado`);
  }, [notify]);

  const removeSaved = (i: number) => setSaved((list) => {
    const next = list.filter((_, j) => j !== i);
    writeJson(SAVED_KEY, next);
    return next;
  });

  const open = (s: GradientState) => {
    change({ ...s, text: state.text, image: s.image.src ? s.image : state.image });
    setView('studio');
  };

  const addColor = (hex: string) => {
    const colors = state.colors.length < 8 ? [...state.colors, hex] : [...state.colors.slice(0, -1), hex];
    change({ ...state, colors, points: pointsFor(colors.length, state.points), stops: colors.length === state.colors.length ? state.stops : evenStops(colors.length) });
    notify(`${hex} agregado al gradiente`);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // composedPath: dentro de un Shadow DOM, e.target apunta al host y no al input real.
      const el = (e.composedPath()[0] ?? e.target) as HTMLElement;
      if (!el.closest) return;
      if (el.closest('input, textarea, select') && (el as HTMLInputElement).type !== 'range') return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (mod || exporting || modal || view !== 'studio') return;
      if (e.key.toLowerCase() === 'r') change(randomState(committed.current));
      if (e.key.toLowerCase() === 'e') setExporting(true);
      if (e.key.toLowerCase() === 's') share();
      if (e.key.toLowerCase() === 'p') setModal('mockup');
      if (e.key === '?') setModal('keys');
      if (e.key === ' ' && el.tagName !== 'BUTTON') { e.preventDefault(); setPaused((p) => !p); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [change, undo, redo, exporting, share, view, modal]);

  const def = TYPES[state.type];
  const pointsMoved = state.type === 'FLOW' ? !!state.pinned : state.points.some((p, i) => {
    const d = DEFAULT_POINTS[i % DEFAULT_POINTS.length];
    return Math.abs(p[0] - d[0]) > 1e-3 || Math.abs(p[1] - d[1]) > 1e-3;
  });
  // Colores del fondo de la página: c0, c1, c2 y el último.
  const cs = state.colors;
  const ambientVars = { '--c0': cs[0], '--c1': cs[1] ?? cs[0], '--c2': cs[2] ?? cs[1] ?? cs[0], '--c3': cs[cs.length - 1] } as React.CSSProperties;

  const previewAspect = () => {
    const r = query('.preview canvas')?.getBoundingClientRect();
    return r && r.height ? r.width / r.height : 16 / 10;
  };

  const toastEl = pendingDraft ? (
    <div className="toast" role="status" style={view === 'studio' ? undefined : { position: 'fixed', top: 18 }}>
      <span className="toast-msg">¿Retomamos donde quedaste?</span>
      <button className="pill-dark" onClick={restoreDraft}>Restaurar borrador</button>
      <button className="toast-x" onClick={() => setPendingDraft(null)} aria-label="Descartar borrador"><IconClose /></button>
    </div>
  ) : toast ? (
    <div className="toast is-plain" role="status" style={view === 'studio' ? undefined : { position: 'fixed', top: 18 }}>
      <span className="toast-msg">{toast}</span>
    </div>
  ) : null;

  const setColor = useCallback((i: number, hex: string) => {
    setState((s) => ({ ...s, colors: s.colors.map((c, j) => (j === i ? hex : c)) }));
  }, []);

  return (
    <div className="app" style={ambientVars}>
      <div className="ambient" aria-hidden />
      <div className="ambient-veil" aria-hidden />

      <header className="topbar">
        <a className="topbar-brand" href="./" onClick={(e) => { e.preventDefault(); setView('studio'); }}>
          <h1>Estudio de gradientes</h1>
          <p>estudios de gradiente: forma, fondo y color</p>
        </a>
        <div className="topbar-right">
          <nav className="pills-nav" aria-label="Secciones">
            {VIEWS.map((v) => (
              <button key={v.id} className={`pill ${v.id === view ? 'is-active' : ''}`} onClick={() => setView(v.id)}>
                {v.label}{v.id === 'saved' && saved.length ? ` ${saved.length}` : ''}
              </button>
            ))}
          </nav>
          <button
            className="theme-switch"
            role="switch"
            aria-checked={theme === 'dark'}
            aria-label="Tema oscuro"
            title={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          >
            <span className="knob">
              {theme === 'dark' ? (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.5 14.1A8.5 8.5 0 1 1 9.9 3.5a6.6 6.6 0 0 0 10.6 10.6z" /></svg>
              ) : (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" /></svg>
              )}
            </span>
          </button>
        </div>
      </header>

      {view === 'gallery' && <div className="page"><Gallery title="Galería" base={state} onOpen={open} /></div>}
      {view === 'saved' && (
        <div className="page">
          <Gallery title="Guardados" items={saved} base={state} onOpen={open} onRemove={removeSaved} empty="Todavía no guardas nada. Usa “Guardar” en el estudio." />
        </div>
      )}
      {view === 'palette' && <div className="page"><Palette current={state.colors} onAdd={addColor} /></div>}
      {view === 'news' && <div className="page"><WhatsNew /></div>}
      {view !== 'studio' && toastEl}

      <div className="studio" hidden={view !== 'studio'}>
        <main className="stage">
          <Preview state={state} frame={frame} paused={paused || view !== 'studio'} tab={tab} showTags={showTags} onMovePoint={movePoint} onMoveLayer={moveLayer} onParams={setParams} onColor={setColor} onCommit={commit} onTime={onTime}>
            {view === 'studio' && toastEl}
            <div className="stage-top">
              <button onClick={() => setShowTags((v) => !v)}>{showTags ? 'Ocultar etiquetas' : 'Mostrar etiquetas'}</button>
            </div>
          </Preview>

          <div className="stopbar-wrap">
            <StopBar colors={state.colors} stops={state.stops} selected={selected} onSelect={setSelected} onLive={(stops) => setState((s) => ({ ...s, stops }))} onCommit={commit} />
            <p className="caption">Las bandas fijan hasta dónde llega cada color{def.draggable ? ' · los anillos del lienzo lo ubican' : ''}</p>
          </div>

          <footer className="meta">
            <div className="meta-name">
              <strong>{state.name}</strong> · {def.label}
            </div>
            <div className="meta-actions">
              <button className="round-btn" onClick={() => setModal('keys')} title="Atajos de teclado (?)" aria-label="Atajos de teclado">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2.5" /><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M7.5 14h9" /></svg>
              </button>
              <button className="round-btn is-last" onClick={() => change(randomState(committed.current))} title="Sorpréndeme (R)" aria-label="Sorpréndeme">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7h3.5c2 0 3.3 1 4.3 2.6l2.4 4.8c1 1.6 2.3 2.6 4.3 2.6H21M3 17h3.5c1.6 0 2.7-.6 3.6-1.7M14.2 8.7c.9-1.1 2-1.7 3.6-1.7H21M18.5 4.5L21 7l-2.5 2.5M18.5 14.5L21 17l-2.5 2.5" /></svg>
              </button>
              <button className="pill-dark" onClick={save}>Guardar</button>
              <button className="pill-dark" onClick={share} title="Compartir (S)">Compartir</button>
              <button className="pill-dark" onClick={() => setModal('mockup')} title="Vista previa (P)">Vista previa</button>
              <button className="pill-light" onClick={() => setExporting(true)} title="Exportar (E)">Exportar</button>
            </div>
          </footer>
        </main>

        <Panel
          state={state}
          onLive={setState}
          onChange={change}
          onCommit={commit}
          onShuffle={shuffle}
          onResetPoints={resetPoints}
          pointsMoved={pointsMoved}
          tab={tab}
          onTab={setTab}
          onTour={() => { setTab('design'); setModal('tour'); }}
          frame={frame}
          onFrame={setFrame}
          selected={Math.min(selected, state.colors.length - 1)}
          onSelect={setSelected}
        />
      </div>

      {modal === 'mockup' && <MockupModal state={state} time={time.current} onClose={() => setModal(null)} />}
      {modal === 'keys' && <ShortcutsModal onClose={() => setModal(null)} />}
      {modal === 'tour' && <Tour onClose={() => setModal(null)} />}
      {exporting && <ExportModal state={state} time={time.current} aspect={previewAspect()} onClose={() => setExporting(false)} />}
    </div>
  );
}
