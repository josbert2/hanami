// @ts-nocheck
import { useEffect, useLayoutEffect, useState } from 'react';
import { fixedOrigin, query } from '../lib/dom';

const STEPS = [
  { target: '.type-box', title: 'Elige un tipo', body: 'Cada tipo dibuja el gradiente de otra forma: campos, franjas, formas o escenas.' },
  { target: '.presets', title: 'Parte de un preset', body: 'Cada tipo trae paletas curadas. Un clic y ya tienes una base para ajustar.' },
  { target: '.preview-wrap', title: 'Mueve los colores', body: 'En Mesh, Flow, Balls y Forms arrastra los anillos para ubicar cada color. Haz clic en una etiqueta para cambiarlo.' },
  { target: '.stopbar', title: 'Reparte el espacio', body: 'Las marcas de la barra deciden cuánto ocupa cada color.' },
  { target: '.meta-actions', title: 'Guarda y exporta', body: 'Guárdalo, compártelo por link, míralo en maquetas o expórtalo a PNG, MP4, CSS, SVG y más.' },
];

export function Tour({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const s = STEPS[step];

  useLayoutEffect(() => {
    const el = query(s.target);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const update = () => {
      const r = query(s.target)?.getBoundingClientRect();
      const o = fixedOrigin();
      setRect(r ? new DOMRect(r.left - o.left, r.top - o.top, r.width, r.height) : null);
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => { window.removeEventListener('resize', update); window.removeEventListener('scroll', update, true); };
  }, [s.target]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (step < STEPS.length - 1) setStep(step + 1);
        else onClose();
      }
      if (e.key === 'ArrowLeft') setStep(Math.max(0, step - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, step]);

  const pad = 8;
  const below = rect ? rect.bottom + 180 < window.innerHeight : true;
  const cardTop = rect ? (below ? rect.bottom + pad + 12 : Math.max(16, rect.top - pad - 12 - 160)) : 100;
  const cardLeft = rect ? Math.min(window.innerWidth - 336, Math.max(16, rect.left)) : 16;

  return (
    <div className="tour" role="dialog" aria-label="Recorrido guiado">
      {rect && (
        <div
          className="tour-hole"
          style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
        />
      )}
      <div className="tour-card" style={{ top: cardTop, left: cardLeft }}>
        <span className="tour-count">{step + 1} / {STEPS.length}</span>
        <h3>{s.title}</h3>
        <p>{s.body}</p>
        <div className="tour-actions">
          <button className="pill-dark" onClick={onClose}>Saltar</button>
          {step > 0 && <button className="pill-dark" onClick={() => setStep(step - 1)}>Atrás</button>}
          <button className="pill-light" onClick={() => (step < STEPS.length - 1 ? setStep(step + 1) : onClose())}>
            {step < STEPS.length - 1 ? 'Siguiente' : 'Listo'}
          </button>
        </div>
      </div>
    </div>
  );
}
