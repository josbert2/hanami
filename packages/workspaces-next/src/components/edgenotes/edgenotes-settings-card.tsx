import { addNoteFromDeck, saveEdgeSettings } from "./edgenotes-actions";
import { EDGE_PALETTES, PALETTE_IDS, SETTINGS_NEW_NOTE_DELAY_MS } from "./edgenotes-constants";
import { useEdgeNotesStore } from "./edgenotes-store";

const paletteLabel = (paletteId: string) => `${paletteId.charAt(0).toUpperCase()}${paletteId.slice(1)}`;

// Ajustes → General → Notas del borde. Same markup as the legacy card (#edgenotes-settings), with its behavior.
export const EdgeNotesSettingsCard = () => {
  const settings = useEdgeNotesStore((state) => state.settings);
  const noteCount = useEdgeNotesStore((state) => state.notes.length);

  const addNote = () => {
    if (!settings.enabled) saveEdgeSettings({ enabled: true });
    window.setTimeout(addNoteFromDeck, SETTINGS_NEW_NOTE_DELAY_MS);
  };

  return (
    <div className="settings-card" id="edgenotes-settings">
      <div className="settings-row">
        <div>
          <div className="settings-label">Activar notas del borde</div>
          <div className="settings-hint">
            Notas adhesivas pegadas al borde, como EdgeNotes. Acerca el mouse al borde para abrirlas. <span id="en-count">{noteCount === 1 ? "1 nota" : `${noteCount} notas`}</span>
          </div>
        </div>
        <button type="button" className="switch" id="en-enabled" role="switch" aria-checked={settings.enabled} aria-label="Activar notas del borde" onClick={() => saveEdgeSettings({ enabled: !settings.enabled })}>
          <i />
        </button>
      </div>
      <div className="settings-row">
        <div>
          <div className="settings-label">Lado</div>
          <div className="settings-hint">En qué borde de la ventana viven.</div>
        </div>
        <div className="en-sides" role="radiogroup" aria-label="Lado">
          <button type="button" role="radio" data-en-side="left" aria-checked={settings.side === "left"} onClick={() => saveEdgeSettings({ side: "left" })}>
            Izquierdo
          </button>
          <button type="button" role="radio" data-en-side="right" aria-checked={settings.side === "right"} onClick={() => saveEdgeSettings({ side: "right" })}>
            Derecho
          </button>
        </div>
      </div>
      <div className="settings-row">
        <div>
          <div className="settings-label">Colores</div>
          <div className="settings-hint">Clic derecho en una nota para cambiar el suyo; Ctrl + . lo rota.</div>
        </div>
        <div className="en-palettes" id="en-palettes" role="radiogroup" aria-label="Colores">
          {PALETTE_IDS.map((paletteId) => (
            <button key={paletteId} type="button" role="radio" className="en-palette-option" data-en-palette={paletteId} aria-checked={settings.palette === paletteId} onClick={() => saveEdgeSettings({ palette: paletteId })}>
              <span>
                {EDGE_PALETTES[paletteId].map((color) => (
                  <i key={color} style={{ background: color }} />
                ))}
              </span>
              {paletteLabel(paletteId)}
            </button>
          ))}
        </div>
      </div>
      <div className="settings-row">
        <div>
          <div className="settings-label">Modo compacto</div>
          <div className="settings-hint">Mismas proporciones, todo más chico.</div>
        </div>
        <button type="button" className="switch" id="en-compact" role="switch" aria-checked={settings.compact} aria-label="Modo compacto" onClick={() => saveEdgeSettings({ compact: !settings.compact })}>
          <i />
        </button>
      </div>
      <div className="settings-row">
        <div>
          <div className="settings-label">Nota nueva</div>
          <div className="settings-hint">También con el + al abrir el riel.</div>
        </div>
        <button type="button" className="settings-button" id="en-new" onClick={addNote}>
          Nueva nota
        </button>
      </div>
    </div>
  );
};
