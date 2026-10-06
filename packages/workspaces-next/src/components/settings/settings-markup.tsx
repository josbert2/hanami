// Generated from the legacy index.html by scripts/html-to-jsx.mjs — same markup as the legacy UI. Regenerate, don't edit by hand.
import { AccentGroup } from "./appearance/accent-group";
import { EdgeNotesSettingsCard } from "./edge-notes-settings-card";
import { InterfaceGroup } from "./appearance/interface-group";
import { LiveTextGroup } from "./appearance/live-text-group";
import { LoaderGroup } from "./appearance/loader-group";
import { MochiGroup } from "./notifications/mochi-group";
import { MotionGroup } from "./appearance/motion-group";
import { NotificationsGroup } from "./notifications/notifications-group";
import { SchemeGroup } from "./appearance/scheme-group";
import { SidebarGroup } from "./appearance/sidebar-group";
import { SoundsGroup } from "./notifications/sounds-group";
import { StatesGroup } from "./states/states-group";
import { SyncSettingsCard } from "./sync-settings-card";
import { ThemesGroup } from "./appearance/themes-group";
import { TypographyGroup } from "./appearance/typography-group";

interface SettingsMarkupProps {
  isSectionShown: (key: string) => boolean;
  isNavCurrent: (key: string) => boolean;
}

export const SettingsMarkup = ({ isSectionShown, isNavCurrent }: SettingsMarkupProps) => (
  <>
    {" "}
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
      <SchemeGroup isSectionShown={isSectionShown} />
      <ThemesGroup isSectionShown={isSectionShown} />
      <AccentGroup isSectionShown={isSectionShown} />
      <InterfaceGroup isSectionShown={isSectionShown} />
      <MotionGroup isSectionShown={isSectionShown} />
      <SidebarGroup isSectionShown={isSectionShown} />
      <TypographyGroup isSectionShown={isSectionShown} />
      <LoaderGroup isSectionShown={isSectionShown} />
      <LiveTextGroup isSectionShown={isSectionShown} />
      <StatesGroup isSectionShown={isSectionShown} />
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
        <EdgeNotesSettingsCard />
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
      <NotificationsGroup isSectionShown={isSectionShown} />
      <SoundsGroup isSectionShown={isSectionShown} />
      <MochiGroup isSectionShown={isSectionShown} />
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
