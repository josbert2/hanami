// Generated from the legacy index.html by scripts/html-to-jsx.mjs — same markup as the legacy UI. Regenerate, don't edit by hand.
import { AccentGroup } from "./appearance/accent-group";
import { AfkSettingsCard } from "./general/afk/afk-settings-card";
import { AgentationGroup } from "./integrations/agentation-group";
import { MicroAppsGroup } from "./micro-apps/micro-apps-group";
import { ConnectorsGroup } from "./integrations/connectors-group";
import { GoveeGroup } from "./integrations/govee-group";
import { TareasGroup } from "./integrations/tareas-group";
import { DoopGroup } from "./integrations/doop-group";
import { ArchivedSessions, ArchivedWorkspaces } from "./archive/archived-sessions";
import { EnvsSection } from "./vault/envs-section";
import { VaultSection } from "./vault/vault-section";
import { DirectorSection } from "@/components/settings/director/director-section";
import { PotetoSection } from "@/components/settings/poteto/poteto-section";
import { TabsEmberSection } from "./tabs-ember/tabs-ember-section";
import { WelcomeBgSection } from "./welcome-bg/welcome-bg-section";
import { PhoneSection } from "./phone/phone-section";
import { BrainMochiSection } from "./brain-mochi/brain-mochi-section";
import { WorkspacesOverview } from "./workspaces/workspaces-overview";
import { AppGroup } from "./general/app-group";
import { DatabaseGroup } from "./general/database-group";
import { EdgeNotesSettingsCard } from "./edge-notes-settings-card";
import { FeatureLog } from "./features/feature-log";
import { GitList } from "./git/git-list";
import { InterfaceGroup } from "./appearance/interface-group";
import { KeysEditor } from "./keys/keys-editor";
import { LiveTextGroup } from "./appearance/live-text-group";
import { LoaderGroup } from "./appearance/loader-group";
import { MochiGroup } from "./notifications/mochi-group";
import { ModelsList } from "./models/models-list";
import { MotionGroup } from "./appearance/motion-group";
import { ChatBackdropGroup } from "./appearance/chat-backdrop-group";
import { LiteGroup } from "./appearance/lite-group";
import { NewWorkspacesGroup } from "./general/new-workspaces-group";
import { NotificationsGroup } from "./notifications/notifications-group";
import { ProfileBoard } from "./general/profile-board";
import { SchemeGroup } from "./appearance/scheme-group";
import { SettingsWorkspaces } from "./general/settings-workspaces";
import { SidebarGroup } from "./appearance/sidebar-group";
import { SoundsGroup } from "./notifications/sounds-group";
import { StatesGroup } from "./states/states-group";
import { ThemesGroup } from "./appearance/themes-group";
import { TypographyGroup } from "./appearance/typography-group";
import { UsageCard } from "./usage/usage-card";
import { SettingsToolsNav } from "./settings-tools-nav";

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
      <button type="button" className="settings-nav-item" data-settings-nav="mochi" aria-current={isNavCurrent("mochi")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <rect x="3" y="4" width="18" height="16" rx="8" />
          <path d="M9.5 11v2M14.5 11v2" />
        </svg>
        <span>
          Mochi
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="micro-apps" aria-current={isNavCurrent("micro-apps")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <rect x="3" y="3" width="7" height="7" rx="2" />
          <rect x="14" y="3" width="7" height="7" rx="2" />
          <rect x="3" y="14" width="7" height="7" rx="2" />
          <rect x="14" y="14" width="7" height="7" rx="2" />
        </svg>
        <span>
          Micro apps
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
      <button type="button" className="settings-nav-item" data-settings-nav="connectors" aria-current={isNavCurrent("connectors")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <path d="M9 7V3M15 7V3M7 7h10v4a5 5 0 0 1-10 0zM12 16v5" />
        </svg>
        <span>
          Conectores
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
      <button type="button" className="settings-nav-item" data-settings-nav="workspaces" aria-current={isNavCurrent("workspaces")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
        <span>
          Workspaces
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="brain-mochi" aria-current={isNavCurrent("brain-mochi")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <circle cx="12" cy="12" r="8" />
          <path d="M8.5 13.5c1 1.2 2.1 1.8 3.5 1.8s2.5-.6 3.5-1.8M12 4v2M12 18v2M4 12h2M18 12h2" />
        </svg>
        <span>
          Cerebro de Mochi
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="welcome-bg" aria-current={isNavCurrent("welcome-bg")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <rect x="3" y="4" width="18" height="16" rx="3" />
          <path d="M7 15h.01M10 12h.01M13 15h.01M16 11h.01M8 9h8" />
        </svg>
        <span>
          Inicio
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="phone" aria-current={isNavCurrent("phone")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <rect x="6" y="2.5" width="12" height="19" rx="3" />
          <path d="M11 18h2" />
        </svg>
        <span>
          Teléfono
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="tabs-ember" aria-current={isNavCurrent("tabs-ember")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <path d="M3 8a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
          <path d="M9 14h.01M12 12h.01M15 15h.01" />
        </svg>
        <span>
          Pestañas
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="director" aria-current={isNavCurrent("director")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <path d="M9 11l3 3 8-8" />
          <path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" />
        </svg>
        <span>
          Director
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="poteto" aria-current={isNavCurrent("poteto")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <path d="M4 7h16M4 12h10M4 17h6" />
          <path d="m15 16 2 2 4-4" />
        </svg>
        <span>
          Poteto
        </span>
      </button>
      <button type="button" className="settings-nav-item" data-settings-nav="vault" aria-current={isNavCurrent("vault")}>
        <svg viewBox="0 0 24 24" width="15" height="15">
          <rect x="4" y="10" width="16" height="11" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
        </svg>
        <span>
          Contraseñas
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
      <SettingsToolsNav />
    </nav>
    <div className="settings-inner">
      <LiteGroup isSectionShown={isSectionShown} />
      <SchemeGroup isSectionShown={isSectionShown} />
      <ThemesGroup isSectionShown={isSectionShown} />
      <AccentGroup isSectionShown={isSectionShown} />
      <InterfaceGroup isSectionShown={isSectionShown} />
      <ChatBackdropGroup isSectionShown={isSectionShown} />
      <MotionGroup isSectionShown={isSectionShown} />
      <SidebarGroup isSectionShown={isSectionShown} />
      <TypographyGroup isSectionShown={isSectionShown} />
      <LoaderGroup isSectionShown={isSectionShown} />
      <LiveTextGroup isSectionShown={isSectionShown} />
      <StatesGroup isSectionShown={isSectionShown} />
      <AppGroup isSectionShown={isSectionShown} />
      <DatabaseGroup isSectionShown={isSectionShown} />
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
        <AfkSettingsCard />
      </section>
      <NewWorkspacesGroup isSectionShown={isSectionShown} />
      <section className="settings-group" data-settings-section="general" hidden={!isSectionShown("general")}>
        <h2>
          Tus workspaces
        </h2>
        <SettingsWorkspaces />
      </section>
      <section className="settings-group" data-settings-section="general" hidden={!isSectionShown("general")} id="profile-board-section">
        <h2>
          Workspaces por perfil
        </h2>
        <p className="settings-hint pb-hint">
          Arrastra un workspace a otro perfil para moverlo. Con Alt lo compartes y queda en los dos.
        </p>
        <ProfileBoard />
      </section>
      <NotificationsGroup isSectionShown={isSectionShown} />
      <SoundsGroup isSectionShown={isSectionShown} />
      <MochiGroup isSectionShown={isSectionShown} />
      <MicroAppsGroup isSectionShown={isSectionShown} />
      <TareasGroup isSectionShown={isSectionShown} />
      <DoopGroup isSectionShown={isSectionShown} />
      <AgentationGroup isSectionShown={isSectionShown} />
      <GoveeGroup isSectionShown={isSectionShown} />
      <ConnectorsGroup isSectionShown={isSectionShown} />
      <section className="settings-group" data-settings-section="keys" hidden={!isSectionShown("keys")}>
        <h2>
          Atajos
        </h2>
        <KeysEditor />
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
        <FeatureLog />
      </section>
      <section className="settings-group" data-settings-section="usage" hidden={!isSectionShown("usage")}>
        <h2>
          Uso · últimos 30 días
        </h2>
        <UsageCard />
      </section>
      <section className="settings-group" data-settings-section="models" hidden={!isSectionShown("models")}>
        <h2>
          Modelos
        </h2>
        <ModelsList />
      </section>
      <section className="settings-group" data-settings-section="git" hidden={!isSectionShown("git")}>
        <h2>
          Control de versiones
        </h2>
        <GitList />
      </section>
      <section className="settings-group" data-settings-section="workspaces" hidden={!isSectionShown("workspaces")}>
        <h2>
          Workspaces
        </h2>
        {isSectionShown("workspaces") ? <WorkspacesOverview /> : null}
      </section>
      <section className="settings-group" data-settings-section="brain-mochi" hidden={!isSectionShown("brain-mochi")}>
        <h2>
          Cerebro de Mochi
        </h2>
        {isSectionShown("brain-mochi") ? <BrainMochiSection /> : null}
      </section>
      <section className="settings-group" data-settings-section="welcome-bg" hidden={!isSectionShown("welcome-bg")}>
        <h2>
          Inicio
        </h2>
        {isSectionShown("welcome-bg") ? <WelcomeBgSection /> : null}
      </section>
      <section className="settings-group" data-settings-section="phone" hidden={!isSectionShown("phone")}>
        <h2>
          Teléfono
        </h2>
        {isSectionShown("phone") ? <PhoneSection /> : null}
      </section>
      <section className="settings-group" data-settings-section="tabs-ember" hidden={!isSectionShown("tabs-ember")}>
        <h2>
          Pestañas
        </h2>
        {isSectionShown("tabs-ember") ? <TabsEmberSection /> : null}
      </section>
      <section className="settings-group" data-settings-section="director" hidden={!isSectionShown("director")}>
        <h2>
          Director
        </h2>
        {isSectionShown("director") ? <DirectorSection /> : null}
      </section>
      <section className="settings-group" data-settings-section="poteto" hidden={!isSectionShown("poteto")}>
        <h2>
          Poteto
        </h2>
        {isSectionShown("poteto") ? <PotetoSection /> : null}
      </section>
      <section className="settings-group" data-settings-section="vault" hidden={!isSectionShown("vault")}>
        <h2>
          Contraseñas
        </h2>
        {isSectionShown("vault") ? <VaultSection /> : null}
        {isSectionShown("vault") ? <EnvsSection /> : null}
      </section>
      <section className="settings-group" data-settings-section="archive" hidden={!isSectionShown("archive")}>
        <h2>
          Workspaces archivados
        </h2>
        <ArchivedWorkspaces />
        <h2>
          Sesiones archivadas
        </h2>
        <ArchivedSessions />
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
