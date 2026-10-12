// @ts-nocheck
import { useEffect } from 'react';

const SHORTCUTS: [string, string][] = [
  ['R', 'Sorpréndeme: tipo y paleta al azar'],
  ['E', 'Exportar'],
  ['S', 'Copiar link para compartir'],
  ['P', 'Vista previa en maquetas'],
  ['Espacio', 'Pausar o reanudar la animación'],
  ['Ctrl + Z', 'Deshacer'],
  ['Ctrl + Shift + Z', 'Rehacer'],
  ['?', 'Mostrar estos atajos'],
  ['← →', 'Mover la marca de la barra de colores seleccionada'],
];

export function ShortcutsModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label="Atajos de teclado">
        <div className="modal-content">
        <header className="modal-head">
          <h3>Atajos de teclado</h3>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">×</button>
        </header>
        <dl className="shortcuts">
          {SHORTCUTS.map(([k, d]) => (
            <div key={k}>
              <dt><kbd>{k}</kbd></dt>
              <dd>{d}</dd>
            </div>
          ))}
        </dl>
        </div>
      </div>
    </div>
  );
}
