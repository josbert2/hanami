// @ts-nocheck
import { useEffect, useState } from 'react';
import type { GradientState } from '../lib/types';
import { renderFrame } from '../render/render';

type Mockup = 'phone' | 'post' | 'slide' | 'desktop';

const MOCKUPS: { id: Mockup; label: string; w: number; h: number }[] = [
  { id: 'phone', label: 'Pantalla de bloqueo', w: 590, h: 1278 },
  { id: 'post', label: 'Post', w: 1080, h: 1350 },
  { id: 'slide', label: 'Diapositiva', w: 1600, h: 900 },
  { id: 'desktop', label: 'Escritorio', w: 1600, h: 1000 },
];

interface Props {
  state: GradientState;
  time: number;
  onClose: () => void;
}

export function MockupModal({ state, time, onClose }: Props) {
  const [mockup, setMockup] = useState<Mockup>('phone');
  const [src, setSrc] = useState<string | null>(null);
  const m = MOCKUPS.find((x) => x.id === mockup)!;

  useEffect(() => {
    setSrc(null);
    // Se dibuja en el siguiente cuadro para que el modal aparezca sin esperar.
    const id = requestAnimationFrame(() => {
      const canvas = document.createElement('canvas');
      canvas.width = m.w;
      canvas.height = m.h;
      renderFrame(canvas.getContext('2d')!, state, time, m.w, m.h, { maxRes: 1200, pixelScale: m.w / 900 });
      setSrc(canvas.toDataURL('image/jpeg', 0.9));
    });
    return () => cancelAnimationFrame(id);
  }, [m, state, time]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const bg = src ? { backgroundImage: `url(${src})` } : { background: `linear-gradient(135deg, ${state.colors.join(', ')})` };
  const now = new Date();
  const clock = now.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="mockup-modal" role="dialog" aria-label="Vista previa">
        <header className="modal-head">
          <div className="pills pills-nav">
            {MOCKUPS.map((x) => (
              <button key={x.id} className={`pill ${x.id === mockup ? 'is-active' : ''}`} onClick={() => setMockup(x.id)}>{x.label}</button>
            ))}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">×</button>
        </header>

        <div className="mockup-stage">
          {mockup === 'phone' && (
            <div className="mk-phone" style={bg}>
              <div className="mk-island" />
              <div className="mk-lock">
                <span className="mk-date">{date}</span>
                <span className="mk-clock">{clock}</span>
              </div>
              <div className="mk-notif">
                <span className="mk-app" />
                <div><strong>Mensajes</strong><span>¿Viste el gradiente nuevo?</span></div>
              </div>
              <div className="mk-home" />
            </div>
          )}

          {mockup === 'post' && (
            <div className="mk-post">
              <div className="mk-post-head">
                <span className="mk-avatar" style={bg} />
                <strong>estudio.gradientes</strong>
                <span>•••</span>
              </div>
              <div className="mk-post-img" style={bg} />
              <div className="mk-post-foot">
                <span>♡ &nbsp;💬 &nbsp;➤</span>
                <p><strong>estudio.gradientes</strong> {state.name} · nuevo estudio de color</p>
              </div>
            </div>
          )}

          {mockup === 'slide' && (
            <div className="mk-slide" style={bg}>
              <div className="mk-slide-text">
                <span>Presentación 2026</span>
                <h3>{state.text.content.trim() || state.name}</h3>
                <p>Una idea que merece un fondo a la altura.</p>
              </div>
              <span className="mk-slide-num">01</span>
            </div>
          )}

          {mockup === 'desktop' && (
            <div className="mk-laptop">
              <div className="mk-screen" style={bg}>
                <div className="mk-menubar"><span>●</span><span>Archivo</span><span>Editar</span><span>Ver</span><span className="mk-menubar-clock">{clock}</span></div>
                <div className="mk-dock">{Array.from({ length: 7 }, (_, i) => <span key={i} />)}</div>
              </div>
              <div className="mk-base" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
