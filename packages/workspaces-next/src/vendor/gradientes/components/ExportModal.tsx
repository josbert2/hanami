// @ts-nocheck
import { useEffect, useMemo, useRef, useState } from 'react';
import { canExportMp4, cssFor, downloadText, exportImage, exportMp4, htmlFor, jsonFor, reactFor, slug, svgFor } from '../lib/export';
import { TYPES, type GradientState } from '../lib/types';
import { IconClose } from './ColorStops';

type Format = 'PNG' | 'JPG' | 'SVG' | 'MP4' | 'HTML' | 'CSS' | 'JSON' | 'React';
const CODE: Format[] = ['CSS', 'JSON', 'React'];

interface Size { label: string; w: number; h: number }
const SIZES: Size[] = [
  { label: 'Igual a la vista previa', w: 2048, h: 0 },
  { label: 'Cuadrado', w: 1080, h: 1080 },
  { label: 'Cuadrado XL', w: 4096, h: 4096 },
  { label: 'Full HD', w: 1920, h: 1080 },
  { label: '4K', w: 3840, h: 2160 },
  { label: 'Teléfono', w: 1290, h: 2796 },
  { label: 'Post IG', w: 1080, h: 1350 },
  { label: 'Historia IG', w: 1080, h: 1920 },
];

interface Props {
  state: GradientState;
  time: number;
  /** Proporción ancho/alto del lienzo, para "Igual a la vista previa". */
  aspect?: number;
  onClose: () => void;
}

export function ExportModal({ state, time, aspect = 16 / 10, onClose }: Props) {
  const animated = TYPES[state.type].animated && state.speed > 0;
  const [formatChoice, setFormat] = useState<Format>('PNG');
  // El tamaño se guarda por nombre: el índice cambia cuando MP4 filtra la lista.
  const [sizeLabel, setSizeLabel] = useState<string>(SIZES[0].label);
  const [custom, setCustom] = useState({ w: 1600, h: 1000 });
  const [seconds, setSeconds] = useState(4);
  const [quality, setQuality] = useState<'fast' | 'high' | 'ultra'>('high');
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const formats: Format[] = ['PNG', 'JPG', 'SVG', ...(animated && canExportMp4() ? (['MP4'] as Format[]) : []), 'HTML', 'CSS', 'JSON', 'React'];
  // Si el formato elegido ya no aplica (p. ej. MP4 en un tipo quieto), vuelve a PNG.
  const format: Format = formats.includes(formatChoice) ? formatChoice : 'PNG';
  const isMp4 = format === 'MP4';
  const code = useMemo(() => (format === 'CSS' ? cssFor(state) : format === 'JSON' ? jsonFor(state) : format === 'React' ? reactFor(state) : ''), [format, state]);
  // H.264 nivel 5.2 admite hasta ~8.9 millones de píxeles por cuadro.
  const fitsMp4 = (s: Size) => s.h === 0 || s.w * s.h <= 8_912_896;
  const sizes = SIZES.filter((s) => !isMp4 || fitsMp4(s));
  const size = sizeLabel === 'custom' ? -1 : Math.max(0, sizes.findIndex((s) => s.label === sizeLabel));
  const limit = isMp4 ? 4096 : 8192;
  const even = (n: number) => (isMp4 ? n & ~1 : n);

  const chosen = (() => {
    if (size === -1) return { w: even(Math.min(limit, Math.max(16, custom.w))), h: even(Math.min(limit, Math.max(16, custom.h))) };
    const s = sizes[size];
    if (s.h === 0) {
      const w = isMp4 ? 1920 : s.w;
      return { w: even(w), h: even(Math.round(w / aspect)) };
    }
    return { w: s.w, h: s.h };
  })();

  const run = async () => {
    setError(null);
    try {
      setProgress(0);
      if (format === 'PNG' || format === 'JPG') await exportImage(state, chosen.w, chosen.h, time, format === 'PNG' ? 'png' : 'jpeg');
      else if (format === 'SVG') downloadText(svgFor(state, chosen.w, chosen.h, time), `${slug(state.name)}.svg`, 'image/svg+xml');
      else if (format === 'HTML') downloadText(htmlFor(state, time), `${slug(state.name)}.html`, 'text/html');
      else if (isMp4) {
        abort.current = new AbortController();
        await exportMp4(state, { width: chosen.w, height: chosen.h, seconds, quality, onProgress: setProgress, signal: abort.current.signal });
      } else {
        const ext = { CSS: 'css', JSON: 'json', React: 'tsx' }[format as 'CSS' | 'JSON' | 'React'];
        downloadText(code, `${slug(state.name)}.${ext}`, 'text/plain');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message);
    } finally {
      setProgress(null);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError('No se pudo copiar al portapapeles');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && progress === null && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, progress]);

  const busy = progress !== null;
  const showSizes = !CODE.includes(format) && format !== 'HTML';

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="modal" role="dialog" aria-label={`Exportar ${state.name}`}>
        <div className="modal-content">
          <header className="modal-head">
            <h3>Exportar {state.name}</h3>
            <button className="modal-close" onClick={onClose} disabled={busy} aria-label="Cerrar"><IconClose /></button>
          </header>

          <div className="modal-row">
            <span className="modal-label">Formato</span>
            <div className="pills format">
              {formats.map((f) => (
                <button key={f} className={`pill ${f === format ? 'is-active' : ''}`} onClick={() => setFormat(f)}>{f}</button>
              ))}
            </div>
          </div>

          {showSizes && (
            <div className="modal-row">
              <span className="modal-label">Tamaño</span>
              <div className="size-grid">
                {sizes.map((s, i) => {
                  const dims = s.h === 0 ? (isMp4 ? `1920×${even(Math.round(1920 / aspect))}` : `${s.w}×${Math.round(s.w / aspect)}`) : `${s.w}×${s.h}`;
                  return (
                    <button key={s.label} className={`size-tile ${i === size ? 'is-active' : ''}`} onClick={() => setSizeLabel(s.label)}>
                      <b>{s.label}</b>
                      <small>{dims}</small>
                    </button>
                  );
                })}
                <button className={`size-tile ${size === -1 ? 'is-active' : ''}`} onClick={() => setSizeLabel('custom')}>
                  <b>Personalizado</b>
                  <small>{chosen.w}×{chosen.h}</small>
                </button>
              </div>
              {size === -1 && (
                <div className="size-custom">
                  <input type="number" min={16} max={limit} value={custom.w} onChange={(e) => setCustom({ ...custom, w: Number(e.target.value) })} aria-label="Ancho" />
                  <span>×</span>
                  <input type="number" min={16} max={limit} value={custom.h} onChange={(e) => setCustom({ ...custom, h: Number(e.target.value) })} aria-label="Alto" />
                  <small className="hint" style={{ flex: 'none' }}>máx. {limit}</small>
                </div>
              )}
            </div>
          )}

          {isMp4 && (
            <>
              <div className="modal-row">
                <span className="modal-label">Duración</span>
                <div className="pills">
                  {[4, 6, 8, 10].map((s) => (
                    <button key={s} className={`pill ${s === seconds ? 'is-active' : ''}`} onClick={() => setSeconds(s)}>{s} s</button>
                  ))}
                </div>
              </div>
              <div className="modal-row">
                <span className="modal-label">Calidad</span>
                <div className="pills">
                  {(['fast', 'high', 'ultra'] as const).map((q) => (
                    <button key={q} className={`pill ${q === quality ? 'is-active' : ''}`} onClick={() => setQuality(q)}>
                      {{ fast: 'Rápida', high: 'Alta', ultra: 'Máxima' }[q]}
                    </button>
                  ))}
                </div>
              </div>
              <p className="hint">30 fps, H.264, en loop sin corte.</p>
            </>
          )}

          {CODE.includes(format) && <pre className="modal-code">{code}</pre>}
          {format === 'HTML' && <p className="hint">Página autónoma con el gradiente a pantalla completa. Mesh, Linear, Radial y Conic van en CSS puro; el resto, como imagen incrustada.</p>}
          {busy && isMp4 && <div className="progress"><div style={{ width: `${(progress ?? 0) * 100}%` }} /></div>}
          {error && <p className="error">{error}</p>}

          <div className="modal-btns">
            {CODE.includes(format) && <button className="btn-secondary" onClick={copy}>{copied ? 'Copiado' : 'Copiar'}</button>}
            {busy && isMp4 ? (
              <button className="btn-secondary" onClick={() => abort.current?.abort()}>Cancelar</button>
            ) : null}
            <button className="btn-primary" onClick={run} disabled={busy}>
              {busy ? (isMp4 ? `Generando… ${Math.round((progress ?? 0) * 100)}%` : 'Generando…') : `Descargar ${format}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
