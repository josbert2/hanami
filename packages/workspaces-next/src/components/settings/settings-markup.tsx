// Generated from the legacy index.html by scripts/html-to-jsx.mjs — same markup as the legacy UI. Regenerate, don't edit by hand.
import { SyncSettingsCard } from "./sync-settings-card";

interface SettingsMarkupProps {
  isSectionShown: (key: string) => boolean;
  isNavCurrent: (key: string) => boolean;
}

export const SettingsMarkup = ({ isSectionShown, isNavCurrent }: SettingsMarkupProps) => (
  <>
    <nav className="settings-nav" aria-label="Secciones de ajustes">
      <label className="settings-search">
        <svg viewBox="0 0 24 24" width="15" height="15">
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input id="settings-search" placeholder="Buscar" autoComplete="off" />
        <kbd>
          /
        </kbd>
      </label>
      <button type="button" className="settings-nav-item" data-settings-nav="general" aria-current={isNavCurrent("general")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
          <circle cx="16" cy="6" r="2" />
          <circle cx="10" cy="12" r="2" />
          <circle cx="18" cy="18" r="2" />
        </svg>
        <span>
          General
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="appearance" aria-current={isNavCurrent("appearance")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <circle cx="13.5" cy="6.5" r="1.5" />
          <circle cx="17.5" cy="10.5" r="1.5" />
          <circle cx="8.5" cy="7.5" r="1.5" />
          <circle cx="6.5" cy="12.5" r="1.5" />
          <path d="M12 2a10 10 0 1 0 0 20c.9 0 1.5-.7 1.5-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.6-.4-1.1 0-.8.7-1.5 1.5-1.5H16a6 6 0 0 0 6-6c0-4.9-4.5-8.8-10-8.8z" />
        </svg>
        <span>
          Apariencia
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="states" aria-current={isNavCurrent("states")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="6" r="3" />
          <circle cx="18" cy="18" r="3" />
          <path d="M9 12h3m0 0 3.4-4.5M12 12l3.4 4.5" />
        </svg>
        <span>
          Estados
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="notifications" aria-current={isNavCurrent("notifications")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        <span>
          Notificaciones
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="keys" aria-current={isNavCurrent("keys")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <rect x="2" y="6" width="20" height="12" rx="2" />
          <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
        </svg>
        <span>
          Atajos
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="models" aria-current={isNavCurrent("models")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
        </svg>
        <span>
          Modelos
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="usage" aria-current={isNavCurrent("usage")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
        </svg>
        <span>
          Uso
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="features" aria-current={isNavCurrent("features")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <path d="M12 3l2.2 5.3L20 9l-4.4 3.8L17 19l-5-3-5 3 1.4-6.2L4 9l5.8-.7z" />
        </svg>
        <span>
          Novedades
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="integrations" aria-current={isNavCurrent("integrations")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
          <path d="M14 6.5h4a2 2 0 0 1 2 2V12M10 17.5H6a2 2 0 0 1-2-2V12" />
        </svg>
        <span>
          Integraciones
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="git" aria-current={isNavCurrent("git")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <circle cx="6" cy="6" r="2.5" />
          <circle cx="6" cy="18" r="2.5" />
          <circle cx="18" cy="8" r="2.5" />
          <path d="M6 8.5v7M18 10.5c0 4-6 3-11 6" />
        </svg>
        <span>
          Control de versiones
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="archive" aria-current={isNavCurrent("archive")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <rect x="3" y="4" width="18" height="4" rx="1" />
          <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4" />
        </svg>
        <span>
          Archivo
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="about" aria-current={isNavCurrent("about")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 16v-4M12 8h.01" />
        </svg>
        <span>
          Acerca de
        </span>
      </button>
    </nav>
    <div className="settings-inner">
      <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
        <h2>
          Esquema de color
        </h2>
        <div className="scheme-cards" id="scheme-cards">
          <button type="button" className="scheme-card" data-scheme-pick="system">
            <span className="scheme-preview is-system">
              <i className="sp-side" />
              <i className="sp-main">
                <b />
                <b />
                <b className="sp-accent" />
              </i>
            </span>
            <strong>
              Sistema
            </strong>
          </button>
          <button type="button" className="scheme-card" data-scheme-pick="light">
            <span className="scheme-preview is-light">
              <i className="sp-side" />
              <i className="sp-main">
                <b />
                <b />
                <b className="sp-accent" />
              </i>
            </span>
            <strong>
              Claro
            </strong>
          </button>
          <button type="button" className="scheme-card" data-scheme-pick="dark">
            <span className="scheme-preview is-dark">
              <i className="sp-side" />
              <i className="sp-main">
                <b />
                <b />
                <b className="sp-accent" />
              </i>
            </span>
            <strong>
              Oscuro
            </strong>
          </button>
        </div>
      </section>
      <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
        <h2>
          Temas
        </h2>
        <div className="theme-cards" id="theme-cards">
          <button type="button" className="theme-card" data-theme-pick="grafito">
            <span className="theme-orbs">
              <i style={{ background: "radial-gradient(circle at 35% 30%, #4a4a4a, #141414 70%)" }} />
              <i className="is-accent" />
            </span>
            <strong>
              Grafito
            </strong>
            <span>
              Gris neutro, sin sombras
            </span>
          </button>
          <button type="button" className="theme-card" data-theme-pick="medianoche">
            <span className="theme-orbs">
              <i style={{ background: "radial-gradient(circle at 35% 30%, #3a4a6b, #0f1420 72%)" }} />
              <i className="is-accent" />
            </span>
            <strong>
              Medianoche
            </strong>
            <span>
              Azul muy oscuro, frío
            </span>
          </button>
          <button type="button" className="theme-card" data-theme-pick="tinta">
            <span className="theme-orbs">
              <i style={{ background: "radial-gradient(circle at 35% 30%, #6b5640, #1a1714 72%)" }} />
              <i className="is-accent" />
            </span>
            <strong>
              Tinta
            </strong>
            <span>
              Negro cálido, como papel quemado
            </span>
          </button>
          <button type="button" className="theme-card" data-theme-pick="bosque">
            <span className="theme-orbs">
              <i style={{ background: "radial-gradient(circle at 35% 30%, #3f5a48, #121815 72%)" }} />
              <i className="is-accent" />
            </span>
            <strong>
              Bosque
            </strong>
            <span>
              Verde apagado, descansa la vista
            </span>
          </button>
          <button type="button" className="theme-card" data-theme-pick="ciruela">
            <span className="theme-orbs">
              <i style={{ background: "radial-gradient(circle at 35% 30%, #5a4673, #17131c 72%)" }} />
              <i className="is-accent" />
            </span>
            <strong>
              Ciruela
            </strong>
            <span>
              Morado oscuro y suave
            </span>
          </button>
          <button type="button" className="theme-card" data-theme-pick="oled">
            <span className="theme-orbs">
              <i style={{ background: "radial-gradient(circle at 35% 30%, #2b2b2b, #000000 72%)" }} />
              <i className="is-accent" />
            </span>
            <strong>
              OLED
            </strong>
            <span>
              Negro puro, para pantallas OLED
            </span>
          </button>
          <button type="button" className="theme-card" data-theme-pick="vidrio">
            <span className="theme-orbs">
              <i style={{ background: "radial-gradient(circle at 35% 30%, #a78bfa, #1c1d22 72%)" }} />
              <i style={{ background: "radial-gradient(circle at 35% 30%, #22d3ee, #1c1d22 72%)" }} />
            </span>
            <strong>
              Vidrio
            </strong>
            <span>
              Translúcido con reflejos de color
            </span>
          </button>
        </div>
        <label className="select" hidden>
          <select id="theme">
            <option value="grafito">
              Grafito
            </option>
            <option value="medianoche">
              Medianoche
            </option>
            <option value="tinta">
              Tinta
            </option>
            <option value="bosque">
              Bosque
            </option>
            <option value="ciruela">
              Ciruela
            </option>
            <option value="oled">
              OLED
            </option>
            <option value="vidrio">
              Vidrio
            </option>
          </select>
        </label>
      </section>
      <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
        <h2>
          Color de acento
        </h2>
        <div className="settings-card accent-select">
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Acento
              </div>
              <div className="settings-hint">
                Botón de enviar, workspace activo, loader y checks (en Grafito).
              </div>
            </div>
            <div className="accent-orbs" id="accent-orbs">
              <button type="button" data-accent-pick="lima" style={{ "--orb": "#c6f432" }} aria-label="Lima" />
              <button type="button" data-accent-pick="azul" style={{ "--orb": "#4da3ff" }} aria-label="Azul" />
              <button type="button" data-accent-pick="violeta" style={{ "--orb": "#a78bfa" }} aria-label="Violeta" />
              <button type="button" data-accent-pick="naranja" style={{ "--orb": "#ff9f43" }} aria-label="Naranja" />
              <button type="button" data-accent-pick="rosa" style={{ "--orb": "#f472b6" }} aria-label="Rosa" />
              <button type="button" data-accent-pick="cian" style={{ "--orb": "#22d3ee" }} aria-label="Cian" />
              <button type="button" data-accent-pick="menta" style={{ "--orb": "#34d399" }} aria-label="Menta" />
              <button type="button" data-accent-pick="rojo" style={{ "--orb": "#ff6b6b" }} aria-label="Rojo" />
              <button type="button" data-accent-pick="ambar" style={{ "--orb": "#fbbf24" }} aria-label="Ámbar" />
              <button type="button" data-accent-pick="blanco" style={{ "--orb": "#f1f1f1" }} aria-label="Blanco" />
            </div>
          </div>
          <label className="select" hidden>
            <select id="accent">
              <option value="lima">
                Lima
              </option>
              <option value="azul">
                Azul
              </option>
              <option value="violeta">
                Violeta
              </option>
              <option value="naranja">
                Naranja
              </option>
              <option value="rosa">
                Rosa
              </option>
              <option value="cian">
                Cian
              </option>
              <option value="menta">
                Menta
              </option>
              <option value="rojo">
                Rojo
              </option>
              <option value="ambar">
                Ámbar
              </option>
              <option value="blanco">
                Blanco
              </option>
            </select>
          </label>
        </div>
      </section>
      <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
        <h2>
          Interfaz
        </h2>
        <div className="settings-card">
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Contraste
              </div>
              <div className="settings-hint">
                Ajusta el contraste de colores y bordes en toda la interfaz.
              </div>
            </div>
            <div className="range-field">
              <output id="out-contrast">
                100%
              </output>
              <input type="range" id="pref-contrast" min="50" max="200" step="5" defaultValue="100" />
            </div>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Opacidad del vidrio
              </div>
              <div className="settings-hint">
                Más alto: menús, diálogos y el cuadro de mensaje más sólidos.
              </div>
            </div>
            <div className="range-field">
              <output id="out-glass">
                80%
              </output>
              <input type="range" id="pref-glass" min="40" max="100" step="5" defaultValue="80" />
            </div>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Colores del diff
              </div>
              <div className="settings-hint">
                Cómo se marcan las líneas agregadas y quitadas.
              </div>
            </div>
            <label className="select">
              <span className="visually-hidden">
                Colores del diff
              </span>
              <select id="pref-diff">
                <option value="classic">
                  Rojo y verde
                </option>
                <option value="colorblind">
                  Azul y naranja
                </option>
              </select>
            </label>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Respuestas nuevas
              </div>
              <div className="settings-hint">
                Cómo se marcan las sesiones con una respuesta que no viste: cada sesión y un número en su workspace, solo un punto en el workspace, o nada.
              </div>
            </div>
            <div className="island-size" role="group" aria-label="Respuestas nuevas">
              <button type="button" data-unread-mode="sessions" aria-pressed="true">
                Por sesión
              </button>
              <button type="button" data-unread-mode="dot" aria-pressed="false">
                Solo un punto
              </button>
              <button type="button" data-unread-mode="off" aria-pressed="false">
                No
              </button>
            </div>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Mensaje fijado
              </div>
              <div className="settings-hint">
                Cuando tu último mensaje queda fuera de vista, arriba aparece lo que pediste en pocas palabras y cómo va Claude con sus tareas. Un clic te lleva al mensaje.
              </div>
            </div>
            <div className="island-size" role="group" aria-label="Mensaje fijado">
              <button type="button" data-pinned-ask="on" aria-pressed="true">
                Siempre
              </button>
              <button type="button" data-pinned-ask="tasks" aria-pressed="false">
                Solo con tareas
              </button>
              <button type="button" data-pinned-ask="off" aria-pressed="false">
                No
              </button>
            </div>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Pestañas de sesiones
              </div>
              <div className="settings-hint">
                Las sesiones que abres quedan como pestañas arriba, estilo Chrome, aunque sean de otro workspace.
              </div>
            </div>
            <button type="button" className="switch" id="pref-sessionTabs" role="switch" aria-checked="false" aria-label="Pestañas de sesiones">
              <i />
            </button>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Línea de tiempo de la conversación
              </div>
              <div className="settings-hint">
                Marcas de tus mensajes a la izquierda; aparece al pasar el mouse por la conversación.
              </div>
            </div>
            <button type="button" className="switch" id="pref-minimap" role="switch" aria-checked="true" aria-label="Línea de tiempo de la conversación">
              <i />
            </button>
          </div>
        </div>
      </section>
      <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
        <h2>
          Movimiento
        </h2>
        <div className="settings-card">
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Animaciones de la interfaz
              </div>
              <div className="settings-hint">
                Paneles, listas y avisos animados. Mochi sigue animado igual.
              </div>
            </div>
            <button type="button" className="switch" id="pref-motion" role="switch" aria-checked="true" aria-label="Animaciones de la interfaz">
              <i />
            </button>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Animación de paneles
              </div>
              <div className="settings-hint">
                Cuánto tarda en abrirse el panel de trabajo, la barra lateral y las sesiones. 0 = instantáneo.
              </div>
            </div>
            <div className="range-field">
              <span className="panel-preview" aria-hidden="true">
                <i />
              </span>
              <output id="out-panel">
                220 ms
              </output>
              <input type="range" id="pref-panel" min="0" max="400" step="20" defaultValue="220" />
            </div>
          </div>
        </div>
      </section>
      <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
        <h2>
          Barra lateral
        </h2>
        <div className="settings-card">
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Sesiones
              </div>
              <div className="settings-hint">
                Lista compacta o tarjetas con hora y rama.
              </div>
            </div>
            <label className="select">
              <span className="visually-hidden">
                Estilo de sesiones
              </span>
              <select id="session-style">
                <option value="list">
                  Lista
                </option>
                <option value="cards">
                  Tarjetas
                </option>
              </select>
            </label>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Barra lateral compacta
              </div>
              <div className="settings-hint">
                Solo iconos para los workspaces, sesiones más apretadas, o ambas.
              </div>
            </div>
            <div className="range-field">
              <span className="compact-preview" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <label className="select">
                <span className="visually-hidden">
                  Barra lateral compacta
                </span>
                <select id="pref-compact">
                  <option value="off">
                    No
                  </option>
                  <option value="rail">
                    Solo workspaces
                  </option>
                  <option value="threads">
                    Solo sesiones
                  </option>
                  <option value="both">
                    Ambas
                  </option>
                </select>
              </label>
            </div>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Agrupar por categoría
              </div>
              <div className="settings-hint">
                En curso, En pausa, Terminados… Apágalo para una lista plana.
              </div>
            </div>
            <button type="button" className="switch" id="pref-grouping" role="switch" aria-checked="true" aria-label="Agrupar por categoría">
              <i />
            </button>
          </div>
        </div>
      </section>
      <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
        <div className="settings-group-head">
          <h2>
            Tipografía
          </h2>
          <label className="advanced-toggle">
            Avanzado 
            <button type="button" className="switch" id="pref-type-advanced" role="switch" aria-checked="false" aria-label="Opciones avanzadas de tipografía">
              <i />
            </button>
          </label>
        </div>
        <div className="settings-card">
          <div className="settings-row is-stacked">
            <div className="type-head">
              <div>
                <div className="settings-label">
                  Fuente de la interfaz 
                  <button type="button" className="type-reset" data-type-reset="font,size,leading" aria-label="Volver a la fuente por defecto" title="Volver a la fuente por defecto" hidden>
                    <svg viewBox="0 0 24 24" width="13" height="13">
                      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                      <path d="M3 3v5h5" />
                    </svg>
                  </button>
                </div>
                <div className="settings-hint">
                  Todo lo que no es código ni terminal.
                </div>
              </div>
              <div className="type-controls">
                <label className="select">
                  <span className="visually-hidden">
                    Fuente
                  </span>
                  <select id="pref-font">
                    <option value="inter">
                      Inter
                    </option>
                    <option value="geist">
                      Geist
                    </option>
                    <option value="manrope">
                      Manrope
                    </option>
                    <option value="plex">
                      IBM Plex Sans
                    </option>
                    <option value="verdana">
                      Verdana
                    </option>
                    <option value="system">
                      Del sistema
                    </option>
                  </select>
                </label>
                <label className="select">
                  <span className="visually-hidden">
                    Tamaño
                  </span>
                  <select id="pref-size">
                    <option value="12">
                      12 px
                    </option>
                    <option value="13">
                      13 px
                    </option>
                    <option value="14">
                      14 px
                    </option>
                    <option value="15">
                      15 px
                    </option>
                    <option value="16">
                      16 px
                    </option>
                  </select>
                </label>
              </div>
            </div>
            <div className="type-advanced" hidden>
              <span className="settings-hint">
                Interlineado
              </span>
              <label className="select">
                <span className="visually-hidden">
                  Interlineado
                </span>
                <select id="pref-leading">
                  <option value="tight">
                    Compacto
                  </option>
                  <option value="normal">
                    Normal
                  </option>
                  <option value="relaxed">
                    Amplio
                  </option>
                </select>
              </label>
            </div>
            <div className="type-sample">
              Usa 
              <span className="chip-sample is-skill">
                <svg viewBox="0 0 24 24" width="13" height="13">
                  <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9Z" />
                  <path d="m4 7.5 8 4.5 8-4.5M12 12v9" />
                </svg>
                Diseño frontend
              </span>
               para arreglar el test inestable en 
              <span className="chip-sample is-file">
                <b className="file-badge is-ts">
                  TS
                </b>
                surface.test.ts
              </span>
               y alinear el encabezado con 
              <span className="chip-sample is-file">
                <svg className="file-react" viewBox="0 0 24 24" width="13" height="13">
                  <circle cx="12" cy="12" r="2" />
                  <ellipse cx="12" cy="12" rx="10" ry="4" />
                  <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)" />
                  <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)" />
                </svg>
                SettingsPanels.tsx
              </span>
               antes de subir.
            </div>
          </div>
          <div className="settings-row is-stacked">
            <div className="type-head">
              <div>
                <div className="settings-label">
                  Fuente de las respuestas
                </div>
                <div className="settings-hint">
                  Lo que escribe Claude. Aparte de la interfaz, pensada para leer.
                </div>
              </div>
              <div className="type-controls">
                <label className="select">
                  <span className="visually-hidden">
                    Fuente de las respuestas
                  </span>
                  <select id="pref-readingFont">
                    <option value="inter">
                      Inter
                    </option>
                    <option value="serif">
                      Source Serif (como Claude)
                    </option>
                    <option value="literata">
                      Literata
                    </option>
                    <option value="geist">
                      Geist
                    </option>
                    <option value="ui">
                      Igual que la interfaz
                    </option>
                  </select>
                </label>
                <label className="select">
                  <span className="visually-hidden">
                    Tamaño de las respuestas
                  </span>
                  <select id="pref-readingSize">
                    <option value="14">
                      14 px
                    </option>
                    <option value="15">
                      15 px
                    </option>
                    <option value="16">
                      16 px
                    </option>
                    <option value="17">
                      17 px
                    </option>
                  </select>
                </label>
              </div>
            </div>
            <div className="reading-sample message-assistant">
              <p>
                La montaña no se conquista; se recorre con respeto. Al comienzo del sendero el aire todavía huele a tierra mojada, y uno avanza 
                <strong>
                  mirando solo el siguiente tramo
                </strong>
                , sin apuro.
              </p>
            </div>
          </div>
          <div className="settings-row is-stacked">
            <div className="type-head">
              <div>
                <div className="settings-label">
                  Fuente monoespaciada
                </div>
                <div className="settings-hint">
                  Código, diffs, archivos y la terminal.
                </div>
              </div>
              <div className="type-controls">
                <label className="select">
                  <span className="visually-hidden">
                    Fuente mono
                  </span>
                  <select id="pref-mono">
                    <option value="jetbrains">
                      JetBrains Mono
                    </option>
                    <option value="geist">
                      Geist Mono
                    </option>
                    <option value="system">
                      Del sistema
                    </option>
                  </select>
                </label>
                <label className="select type-advanced" hidden>
                  <span className="visually-hidden">
                    Tamaño mono
                  </span>
                  <select id="pref-monoSize">
                    <option value="11">
                      11 px
                    </option>
                    <option value="12">
                      12 px
                    </option>
                    <option value="13">
                      13 px
                    </option>
                    <option value="14">
                      14 px
                    </option>
                  </select>
                </label>
              </div>
            </div>
            <div className="diff-card type-mono-sample">
              <div className="diff-card-head">
                <svg viewBox="0 0 24 24" width="14" height="14">
                  <path d="m8 18-6-6 6-6M16 6l6 6-6 6" />
                </svg>
                <span className="diff-card-file">
                  src/formatUser.ts
                </span>
                <span className="diff-card-stat">
                  <span className="del">
                    -1
                  </span>
                  <span className="add">
                    +1
                  </span>
                </span>
              </div>
              <div className="diff-card-body">
                <div className="diff-row is-ctx">
                  <span className="diff-no">
                    1
                  </span>
                  <span className="diff-no">
                    1
                  </span>
                  <span className="diff-sign" />
                  <span className="diff-code">
                    <span className="tok-k">
                      export function
                    </span>
                    <span className="tok-f">
                      formatUser
                    </span>
                    (user: User) {"{"}
                  </span>
                </div>
                <div className="diff-row is-del">
                  <span className="diff-no">
                    2
                  </span>
                  <span className="diff-no" />
                  <span className="diff-sign">
                    -
                  </span>
                  <span className="diff-code">
                    <span className="tok-k">
                      return
                    </span>
                     user.name.
                    <span className="tok-f">
                      toUpperCase
                    </span>
                    ();
                  </span>
                </div>
                <div className="diff-row is-add">
                  <span className="diff-no" />
                  <span className="diff-no">
                    2
                  </span>
                  <span className="diff-sign">
                    +
                  </span>
                  <span className="diff-code">
                    <span className="tok-k">
                      return
                    </span>
                    <span className="tok-s">
                      `${"{"}user.name{"}"} {"<"}${"{"}user.email{"}"}{">"}`
                    </span>
                    ; 
                    <span className="tok-c">
                      // 0O 1lI
                    </span>
                  </span>
                </div>
                <div className="diff-row is-ctx">
                  <span className="diff-no">
                    3
                  </span>
                  <span className="diff-no">
                    3
                  </span>
                  <span className="diff-sign" />
                  <span className="diff-code">
                    {"}"}
                  </span>
                </div>
              </div>
            </div>
            <pre className="terminal-sample">
              <span className="t-lime">
                VITE v7.1.1
              </span>
               ready in 
              <b>
                1.24s
              </b>
               ➜ Local: 
              <u>
                http://127.0.0.1:5173/
              </u>
              <span className="t-green">
                ✓ 85 passed
              </span>
              <span className="t-amber">
                △ 2 warnings
              </span>
              <span className="t-red">
                × 0 failed
              </span>
            </pre>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Ajuste de línea
              </div>
              <div className="settings-hint">
                Parte las líneas largas en código, diffs y archivos.
              </div>
            </div>
            <button type="button" className="switch" id="pref-wrap" role="switch" aria-checked="false" aria-label="Ajuste de línea">
              <i />
            </button>
          </div>
        </div>
      </section>
      <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
        <h2>
          Loader
        </h2>
        <div className="settings-card">
          <div className="settings-row is-stacked">
            <div>
              <div className="settings-label">
                Animación mientras Claude trabaja
              </div>
              <div className="settings-hint">
                La que sale junto a "Pensando", en el panel y en las tarjetas de trabajo.
              </div>
            </div>
            <div className="loader-families" id="loader-families" role="tablist" aria-label="Familias de loaders" />
            <div className="loader-picks" id="loader-picks" />
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Color del loader
              </div>
              <div className="settings-hint">
                Del acento del tema o uno fijo.
              </div>
            </div>
            <div className="loader-colors" id="loader-colors" />
          </div>
        </div>
      </section>
      <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
        <h2>
          Texto en vivo
        </h2>
        <div className="settings-card">
          <div className="settings-row is-stacked">
            <div className="type-head">
              <div>
                <div className="settings-label">
                  Cómo entran las respuestas de Claude
                </div>
                <div className="settings-hint">
                  Palabra por palabra, pasando por el color antes de asentarse.
                </div>
              </div>
              <div className="stream-head-actions">
                <button type="button" className="ghost stream-replay" id="stream-kobra" title="20 palabras/s, 180 ms, solo opacidad y color">
                  Igual a Kobra
                </button>
                <button type="button" className="ghost stream-replay" id="stream-replay">
                  <svg viewBox="0 0 24 24" width="13" height="13">
                    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                  Repetir
                </button>
              </div>
            </div>
            <div className="stream-preview message-assistant" id="stream-preview" aria-live="off" />
            <div className="stream-texts">
              <div className="loader-families" id="stream-samples" role="tablist" aria-label="Texto de ejemplo" />
              <input type="text" className="stream-custom-text" id="stream-custom-text" placeholder="O pega tu propio texto…" autoComplete="off" />
            </div>
            <div className="loader-families" id="stream-motions" role="radiogroup" aria-label="Movimiento" />
          </div>
          <div className="settings-row" data-stream-tuning="">
            <div>
              <div className="settings-label">
                Intensidad
              </div>
              <div className="settings-hint">
                Cuánto se mueve cada palabra al entrar.
              </div>
            </div>
            <div className="range-field">
              <output id="out-stream-intensity">
                1×
              </output>
              <input type="range" id="pref-stream-intensity" min="0.4" max="2" step="0.1" defaultValue="1" />
            </div>
          </div>
          <div className="settings-row" data-stream-tuning="">
            <div>
              <div className="settings-label">
                Unidad
              </div>
              <div className="settings-hint">
                Entra de a palabras o de a letras.
              </div>
            </div>
            <div className="loader-families stream-units" id="stream-units" role="tablist" aria-label="Unidad" />
          </div>
          <div className="settings-row" data-stream-tuning="">
            <div>
              <div className="settings-label">
                Color
              </div>
              <div className="settings-hint">
                El del workspace, el acento del tema o uno fijo.
              </div>
            </div>
            <div className="stream-colors-field">
              <div className="loader-colors" id="stream-colors" />
              <label className="stream-custom-color" title="Elegir otro color">
                +
                <input type="color" id="stream-custom-color" defaultValue="#3b9eff" aria-label="Elegir otro color" />
              </label>
            </div>
          </div>
          <div className="settings-row" data-stream-tuning="">
            <div>
              <div className="settings-label">
                Velocidad
              </div>
              <div className="settings-hint">
                Palabras por segundo. Si llega mucho de golpe, se apura sola.
              </div>
            </div>
            <div className="range-field">
              <output id="out-stream-speed">
                20 pal/s
              </output>
              <input type="range" id="pref-stream-speed" min="6" max="60" step="1" defaultValue="20" />
            </div>
          </div>
          <div className="settings-row" data-stream-tuning="">
            <div>
              <div className="settings-label">
                Tiempo del color
              </div>
              <div className="settings-hint">
                Cuánto tarda cada palabra en pasar del degradado al blanco.
              </div>
            </div>
            <div className="stream-settle">
              <button type="button" className="stream-step" data-stream-step="-30" aria-label="30 ms más rápido">
                −30
              </button>
              <div className="range-field">
                <output id="out-stream-settle">
                  870 ms
                </output>
                <input type="range" id="pref-stream-settle" min="120" max="3000" step="10" defaultValue="870" />
              </div>
              <button type="button" className="stream-step" data-stream-step="30" aria-label="30 ms más lento">
                +30
              </button>
            </div>
          </div>
          <div className="settings-row" data-stream-tuning="">
            <div>
              <div className="settings-label">
                Punto que late
              </div>
              <div className="settings-hint">
                Un punto que va pegado a la palabra que está llegando.
              </div>
            </div>
            <button type="button" className="switch" id="pref-stream-dot" role="switch" aria-checked="false" aria-label="Punto que late">
              <i />
            </button>
          </div>
          <div className="settings-row" data-stream-tuning="">
            <div>
              <div className="settings-label">
                Difuminado
              </div>
              <div className="settings-hint">
                Cuán borrosa llega cada palabra antes de enfocarse. 0 lo apaga.
              </div>
            </div>
            <div className="range-field">
              <output id="out-stream-blur">
                0 px
              </output>
              <input type="range" id="pref-stream-blur" min="0" max="16" step="1" defaultValue="0" />
            </div>
          </div>
        </div>
      </section>
      <section className="settings-group" data-settings-section="states" hidden={!isSectionShown("states")}>
        <h2>
          Estados
        </h2>
        <div className="states-studio" id="states-studio" data-unify="on" />
      </section>
      <section className="settings-group" data-settings-section="general" hidden={!isSectionShown("general")}>
        <h2>
          Base de datos
        </h2>
        <div className="settings-card">
          <div className="settings-row">
            <div>
              <div className="settings-label">
                MySQL
              </div>
              <div className="settings-hint" id="db-status">
                Revisando…
              </div>
            </div>
            <span className="db-dot" id="db-dot" />
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Guardar como seeds
              </div>
              <div className="settings-hint">
                Copia tus agentes y tus preferencias al repo (packages/workspaces/seeds). En otra PC, Workspaces arranca con ellos.
              </div>
            </div>
            <div className="settings-actions">
              <button type="button" className="settings-button" id="db-export-seeds">
                Guardar seeds
              </button>
              <button type="button" className="settings-button" id="db-sync-seeds">
                Sincronizar y subir
              </button>
            </div>
          </div>
        </div>
        <h3 className="settings-subhead">
          Sincronizar entre PCs
        </h3>
        <SyncSettingsCard />
      </section>
      <section className="settings-group" data-settings-section="general" hidden={!isSectionShown("general")}>
        <h2>
          Notas del borde
        </h2>
        <div className="settings-card" id="edgenotes-settings">
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Activar notas del borde
              </div>
              <div className="settings-hint">
                Notas adhesivas pegadas al borde, como EdgeNotes. Acerca el mouse al borde para abrirlas. 
                <span id="en-count" />
              </div>
            </div>
            <button type="button" className="switch" id="en-enabled" role="switch" aria-checked="false" aria-label="Activar notas del borde">
              <i />
            </button>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Lado
              </div>
              <div className="settings-hint">
                En qué borde de la ventana viven.
              </div>
            </div>
            <div className="en-sides" role="radiogroup" aria-label="Lado">
              <button type="button" role="radio" data-en-side="left" aria-checked="false">
                Izquierdo
              </button>
              <button type="button" role="radio" data-en-side="right" aria-checked="true">
                Derecho
              </button>
            </div>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Colores
              </div>
              <div className="settings-hint">
                Clic derecho en una nota para cambiar el suyo; Ctrl + . lo rota.
              </div>
            </div>
            <div className="en-palettes" id="en-palettes" role="radiogroup" aria-label="Colores" />
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Modo compacto
              </div>
              <div className="settings-hint">
                Mismas proporciones, todo más chico.
              </div>
            </div>
            <button type="button" className="switch" id="en-compact" role="switch" aria-checked="false" aria-label="Modo compacto">
              <i />
            </button>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Nota nueva
              </div>
              <div className="settings-hint">
                También con el + al abrir el riel.
              </div>
            </div>
            <button type="button" className="settings-button" id="en-new">
              Nueva nota
            </button>
          </div>
        </div>
      </section>
      <section className="settings-group" data-settings-section="general" hidden={!isSectionShown("general")}>
        <h2>
          Modo ausente
        </h2>
        <div className="settings-card afk-settings" id="afk-settings">
          <div className="afk-settings-grid">
            <div className="afk-settings-rows">
              <div className="settings-row">
                <div>
                  <div className="settings-label">
                    Activar modo ausente
                  </div>
                  <div className="settings-hint">
                    Mochi se duerme cuando no tocas nada. Cualquier tecla te devuelve.
                  </div>
                </div>
                <button type="button" className="switch" id="afk-enabled" role="switch" aria-checked="true" aria-label="Activar modo ausente">
                  <i />
                </button>
              </div>
              <div className="settings-row">
                <div>
                  <div className="settings-label">
                    Entrar después de
                  </div>
                  <div className="settings-hint">
                    Sin teclado ni mouse.
                  </div>
                </div>
                <label className="select">
                  <span className="visually-hidden">
                    Entrar después de
                  </span>
                  <select id="afk-minutes">
                    <option value="2">
                      2 min
                    </option>
                    <option value="5">
                      5 min
                    </option>
                    <option value="10">
                      10 min
                    </option>
                    <option value="15">
                      15 min
                    </option>
                    <option value="30">
                      30 min
                    </option>
                  </select>
                </label>
              </div>
              <div className="settings-row">
                <div>
                  <div className="settings-label">
                    Plantilla
                  </div>
                  <div className="settings-hint">
                    Cómo se ve la pantalla.
                  </div>
                </div>
              </div>
              <div className="afk-template-grid" id="afk-template-grid" role="radiogroup" aria-label="Plantilla" />
              <div className="settings-row" id="afk-palette-row">
                <div>
                  <div className="settings-label">
                    Paleta
                  </div>
                  <div className="settings-hint">
                    Los colores del fondo.
                  </div>
                </div>
                <div className="afk-palettes" id="afk-palettes" role="radiogroup" aria-label="Paleta" />
              </div>
              <div className="afk-3d-options" id="afk-3d-options" hidden>
                <div className="settings-row">
                  <div>
                    <div className="settings-label">
                      Material
                    </div>
                    <div className="settings-hint">
                      De qué está hecho Mochi.
                    </div>
                  </div>
                  <div className="afk-3d-chips" id="afk-3d-materials" role="radiogroup" aria-label="Material" />
                </div>
                <div className="settings-row">
                  <div>
                    <div className="settings-label">
                      Fondo
                    </div>
                    <div className="settings-hint">
                      El tipo de gradiente que se mueve detrás.
                    </div>
                  </div>
                  <div className="afk-3d-chips is-wrap" id="afk-3d-modes" role="radiogroup" aria-label="Fondo" />
                </div>
                <div className="settings-row">
                  <div>
                    <div className="settings-label">
                      Colores del fondo
                    </div>
                    <div className="settings-hint">
                      Mochi también los refleja.
                    </div>
                  </div>
                  <div className="afk-3d-palettes" id="afk-3d-palettes" role="radiogroup" aria-label="Colores del fondo" />
                </div>
                <div className="settings-row">
                  <div>
                    <div className="settings-label">
                      Grano
                    </div>
                    <div className="settings-hint">
                      Textura de película sobre el fondo.
                    </div>
                  </div>
                  <input className="afk-3d-range" type="range" id="afk-3d-grain" min="0" max="1" step="0.05" aria-label="Grano" />
                </div>
                <div className="settings-row">
                  <div>
                    <div className="settings-label">
                      Movimiento del fondo
                    </div>
                    <div className="settings-hint">
                      Más lento cuesta menos.
                    </div>
                  </div>
                  <input className="afk-3d-range" type="range" id="afk-3d-speed" min="0" max="3" step="0.1" aria-label="Movimiento del fondo" />
                </div>
              </div>
              <div className="settings-row">
                <div>
                  <div className="settings-label">
                    Color de Mochi
                  </div>
                  <div className="settings-hint">
                    Solo en la pantalla de ausente.
                  </div>
                </div>
                <div className="afk-mochi-colors" id="afk-mochi-colors" role="radiogroup" aria-label="Color de Mochi" />
              </div>
              <div className="settings-row">
                <div>
                  <div className="settings-label">
                    Mensaje
                  </div>
                  <div className="settings-hint">
                    Lo que dice la pantalla.
                  </div>
                </div>
                <input className="afk-message" id="afk-message" maxLength={60} placeholder="Fui por un café" autoComplete="off" />
              </div>
              <div className="settings-row">
                <div>
                  <div className="settings-label">
                    Mostrar lo que sigue corriendo
                  </div>
                  <div className="settings-hint">
                    Sesiones trabajando, lo que terminó y lo que te espera.
                  </div>
                </div>
                <button type="button" className="switch" id="afk-showRuns" role="switch" aria-checked="true" aria-label="Mostrar lo que sigue corriendo">
                  <i />
                </button>
              </div>
              <div className="settings-row">
                <div>
                  <div className="settings-label">
                    Entrar ahora
                  </div>
                  <div className="settings-hint">
                    Para irte sin esperar.
                  </div>
                </div>
                <kbd>
                  Alt A
                </kbd>
              </div>
            </div>
            <div className="afk-preview-box">
              <div className="settings-label">
                Vista previa
              </div>
              <div className="afk-preview-frame">
                <div className="afk is-preview" id="afk-preview" aria-hidden="true" />
              </div>
              <button type="button" className="settings-button" id="afk-try">
                Probar ahora
              </button>
            </div>
          </div>
        </div>
      </section>
      <section className="settings-group" data-settings-section="general" hidden={!isSectionShown("general")}>
        <h2>
          Workspaces nuevos
        </h2>
        <div className="settings-card">
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Modelo por defecto
              </div>
              <div className="settings-hint">
                El que trae cada workspace al crearlo.
              </div>
            </div>
            <label className="select">
              <span className="visually-hidden">
                Modelo por defecto
              </span>
              <select id="default-model" />
            </label>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Esfuerzo por defecto
              </div>
              <div className="settings-hint">
                Cuánto piensa Claude antes de responder.
              </div>
            </div>
            <label className="select">
              <span className="visually-hidden">
                Esfuerzo por defecto
              </span>
              <select id="default-effort" />
            </label>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Acceso por defecto
              </div>
              <div className="settings-hint">
                Qué puede hacer Claude sin preguntarte.
              </div>
            </div>
            <label className="select">
              <span className="visually-hidden">
                Acceso por defecto
              </span>
              <select id="default-access" />
            </label>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Archivar solas las sesiones sin uso
              </div>
              <div className="settings-hint">
                Las que no tocas hace un tiempo pasan a Archivadas. Las fijadas nunca.
              </div>
            </div>
            <label className="select">
              <span className="visually-hidden">
                Archivar sesiones sin uso
              </span>
              <select id="pref-autoArchiveDays">
                <option value="0">
                  Nunca
                </option>
                <option value="7">
                  Tras 7 días
                </option>
                <option value="14">
                  Tras 14 días
                </option>
                <option value="30">
                  Tras 30 días
                </option>
              </select>
            </label>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Archivar al mergear o cerrar su PR
              </div>
              <div className="settings-hint">
                Las sesiones de esa rama pasan a Archivadas. Nunca las de main ni las fijadas.
              </div>
            </div>
            <button type="button" className="switch" id="pref-archiveOnMerge" role="switch" aria-checked="true" aria-label="Archivar al mergear o cerrar su PR">
              <i />
            </button>
          </div>
        </div>
      </section>
      <section className="settings-group" data-settings-section="general" hidden={!isSectionShown("general")}>
        <h2>
          Tus workspaces
        </h2>
        <div className="settings-card" id="settings-workspaces" />
      </section>
      <section className="settings-group" data-settings-section="general" hidden={!isSectionShown("general")} id="profile-board-section">
        <h2>
          Workspaces por perfil
        </h2>
        <p className="settings-hint pb-hint">
          Arrastra un workspace a otro perfil para moverlo. Con Alt lo compartes y queda en los dos.
        </p>
        <div className="profile-board" id="profile-board" />
      </section>
      <section className="settings-group" data-settings-section="notifications" hidden={!isSectionShown("notifications")}>
        <h2>
          Notificaciones
        </h2>
        <div className="settings-card">
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Dónde aparecen
              </div>
              <div className="settings-hint">
                Sobre el cuadro de mensaje (por defecto) o como tarjetas en la esquina.
              </div>
            </div>
            <label className="select">
              <span className="visually-hidden">
                Estilo de avisos
              </span>
              <select id="notice-style">
                <option value="composer">
                  Sobre el cuadro de mensaje
                </option>
                <option value="corner">
                  En la esquina
                </option>
              </select>
            </label>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Ver cómo se ven
              </div>
              <div className="settings-hint">
                Muestra por unos segundos los avisos sobre el cuadro de mensaje y uno de cada tipo arriba a la derecha.
              </div>
            </div>
            <button type="button" className="settings-button" id="notice-examples">
              Ver ejemplos
            </button>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Avisos del sistema
              </div>
              <div className="settings-hint">
                Cuando terminó, te necesita o falló, y no estás mirando la app: un aviso del escritorio. Clic en el aviso te lleva a la sesión.
              </div>
            </div>
            <button type="button" className="switch" id="pref-desktopNotify" role="switch" aria-checked="false" aria-label="Avisos del sistema">
              <i />
            </button>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Cuando termina
              </div>
              <div className="settings-hint">
                Con el resumen de archivos cambiados y “Ver diff”.
              </div>
            </div>
            <button type="button" className="switch" data-notify="finished" role="switch" aria-checked="true" aria-label="Cuando termina">
              <i />
            </button>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Cuando pide permiso
              </div>
              <div className="settings-hint">
                Permitir o rechazar desde el aviso.
              </div>
            </div>
            <button type="button" className="switch" data-notify="approval" role="switch" aria-checked="true" aria-label="Cuando pide permiso">
              <i />
            </button>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Cuando pregunta
              </div>
              <div className="settings-hint">
                Te lleva a la tarjeta de preguntas.
              </div>
            </div>
            <button type="button" className="switch" data-notify="question" role="switch" aria-checked="true" aria-label="Cuando pregunta">
              <i />
            </button>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Sugerir entrenamiento al terminar
              </div>
              <div className="settings-hint">
                Si una tarea usó agentes, al terminar te pregunta si los mandas al Mentor a entrenar con esa sesión. Entrenar gasta tokens.
              </div>
            </div>
            <button type="button" className="switch" id="pref-mentorOffer" role="switch" aria-checked="false" aria-label="Sugerir entrenamiento al terminar">
              <i />
            </button>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Solo si Lens no está al frente
              </div>
              <div className="settings-hint">
                No te avisa de lo que ya estás mirando.
              </div>
            </div>
            <button type="button" className="switch" data-notify="onlyWhenHidden" role="switch" aria-checked="true" aria-label="Solo si Lens no está al frente">
              <i />
            </button>
          </div>
        </div>
      </section>
      <section className="settings-group" data-settings-section="notifications" hidden={!isSectionShown("notifications")}>
        <h2>
          Sonidos
        </h2>
        <div className="settings-card">
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Sonidos
              </div>
              <div className="settings-hint">
                Un aviso corto según lo que pase. Elige cuáles, cómo suenan y qué tan fuerte.
              </div>
            </div>
            <button type="button" className="switch" id="pref-sounds" role="switch" aria-checked="true" aria-label="Sonidos">
              <i />
            </button>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Sonidos de Mochi
              </div>
              <div className="settings-hint">
                Un sonido distinto para cada momento.
              </div>
            </div>
            <button type="button" className="switch" data-notify="sounds" role="switch" aria-checked="true" aria-label="Sonidos de Mochi">
              <i />
            </button>
          </div>
          <div className="sound-settings" id="sound-settings">
            <div className="sound-line">
              <span className="sound-line-label">
                Volumen
              </span>
              <div className="range-field">
                <output id="sound-volume-out">
                  60%
                </output>
                <input type="range" id="sound-volume" min="0" max="100" step="5" defaultValue="60" aria-label="Volumen" />
              </div>
            </div>
            <div className="sound-line">
              <span className="sound-line-label">
                Cómo suena
              </span>
              <div className="sound-styles" id="sound-styles" />
            </div>
            <div className="sound-events" id="sound-events" />
            <div className="sound-line">
              <span className="sound-line-label">
                Solo en segundo plano
                <small>
                  Callado mientras miras la app
                </small>
              </span>
              <button type="button" className="switch" id="sound-hidden" role="switch" aria-checked="false" aria-label="Solo en segundo plano">
                <i />
              </button>
            </div>
          </div>
        </div>
      </section>
      <section className="settings-group" data-settings-section="notifications" hidden={!isSectionShown("notifications")}>
        <h2>
          Mochi
        </h2>
        <div className="settings-card">
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Dónde vive Mochi
              </div>
              <div className="settings-hint">
                Arriba en el header, o como burbuja abajo a la derecha del chat que se abre en tarjeta cuando pasa algo.
              </div>
            </div>
            <div className="island-place" role="radiogroup" aria-label="Dónde vive Mochi">
              <button type="button" role="radio" className="island-place-option" data-island-place="header" aria-checked="true">
                <span className="island-place-art is-header">
                  <i />
                  <b />
                  <em />
                </span>
                Arriba en el header
              </button>
              <button type="button" role="radio" className="island-place-option" data-island-place="corner" aria-checked="false">
                <span className="island-place-art is-corner">
                  <i />
                  <b />
                  <em />
                </span>
                Abajo a la derecha
              </button>
            </div>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Tamaño de Mochi
              </div>
              <div className="settings-hint">
                Mochi, su texto y su tarjeta, arriba o en la esquina.
              </div>
            </div>
            <div className="island-size" role="group" aria-label="Tamaño de Mochi">
              <button type="button" data-island-size="s" aria-pressed="false">
                <i style={{ "--d": "10px" }} />
                Pequeño
              </button>
              <button type="button" data-island-size="m" aria-pressed="true">
                <i style={{ "--d": "13px" }} />
                Mediano
              </button>
              <button type="button" data-island-size="l" aria-pressed="false">
                <i style={{ "--d": "16px" }} />
                Grande
              </button>
            </div>
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                La isla muestra los otros workspaces
              </div>
              <div className="settings-hint">
                Debajo del que te necesita, lo que está corriendo en los demás. Apagado, solo el que te necesita y el workspace abierto.
              </div>
            </div>
            <button type="button" className="switch" id="pref-islandOthers" role="switch" aria-checked="true" aria-label="La isla muestra los otros workspaces">
              <i />
            </button>
          </div>
        </div>
      </section>
      <section className="settings-group" data-settings-section="integrations" hidden={!isSectionShown("integrations")}>
        <h2>
          Agentation
        </h2>
        <div className="settings-card">
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Conexión
              </div>
              <div className="settings-hint" id="settings-agentation-status">
                Servidor en localhost:4747
              </div>
            </div>
            <span className="settings-dot" id="settings-agentation-dot" />
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-label">
                Despertar workspaces
              </div>
              <div className="settings-hint">
                Si le mandas anotaciones a un workspace quieto, retoma su última sesión y las resuelve.
              </div>
            </div>
            <button type="button" className="switch" id="setting-wake" role="switch" aria-checked="true">
              <i />
            </button>
          </div>
        </div>
      </section>
      <section className="settings-group" data-settings-section="keys" hidden={!isSectionShown("keys")}>
        <h2>
          Atajos
        </h2>
        <div className="settings-card" id="settings-keys" />
      </section>
      <section className="settings-group" data-settings-section="features" hidden={!isSectionShown("features")}>
        <div className="settings-group-head">
          <h2>
            Novedades
          </h2>
          <a className="features-open" href="/features/" target="_blank" rel="noopener">
            Abrir en una pestaña
          </a>
        </div>
        <div id="settings-features" />
      </section>
      <section className="settings-group" data-settings-section="usage" hidden={!isSectionShown("usage")}>
        <h2>
          Uso · últimos 30 días
        </h2>
        <div className="settings-card usage-card" id="settings-usage" />
      </section>
      <section className="settings-group" data-settings-section="models" hidden={!isSectionShown("models")}>
        <h2>
          Modelos
        </h2>
        <div className="settings-card" id="settings-models" />
      </section>
      <section className="settings-group" data-settings-section="git" hidden={!isSectionShown("git")}>
        <h2>
          Control de versiones
        </h2>
        <div className="settings-card" id="settings-git" />
      </section>
      <section className="settings-group" data-settings-section="archive" hidden={!isSectionShown("archive")}>
        <h2>
          Sesiones archivadas
        </h2>
        <div className="settings-card" id="settings-archive" />
      </section>
      <section className="settings-group" data-settings-section="about" hidden={!isSectionShown("about")}>
        <h2>
          Acerca de
        </h2>
        <div className="settings-card">
          <div className="settings-row">
            <div className="settings-label">
              Servidor
            </div>
            <code>
              localhost:4360
            </code>
          </div>
          <div className="settings-row">
            <div className="settings-label">
              Workspaces guardados en
            </div>
            <code>
              ~/.config/react-scan-lens/workspaces.json
            </code>
          </div>
          <div className="settings-row">
            <div className="settings-label">
              Sesiones
            </div>
            <code>
              ~/.claude/projects
            </code>
          </div>
          <div className="settings-row">
            <div className="settings-label">
              Mochi
            </div>
            <a href="/mochi.html">
              Ver todos los efectos →
            </a>
          </div>
        </div>
      </section>
    </div>
  </>
);
