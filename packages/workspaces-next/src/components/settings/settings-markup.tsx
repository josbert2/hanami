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
import { SkillsList } from "./skills/skills-list";
import { PluginsSection } from "./plugins/plugins-section";
import { SettingsOpenTabs } from "./settings-open-tabs";
import { AgentsView } from "@/components/views/agents/agents-view";
import { SettingsCategoryNav } from "./settings-category-nav";

interface SettingsMarkupProps {
  section: string;
  isSectionShown: (key: string) => boolean;
  isNavCurrent: (key: string) => boolean;
}

export const SettingsMarkup = ({ section, isSectionShown, isNavCurrent }: SettingsMarkupProps) => (
  <>
    {" "}
    <SettingsCategoryNav section={section} isNavCurrent={isNavCurrent} />
    <div className="settings-inner">
      <SettingsOpenTabs />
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
      <section className="settings-group" data-settings-section="agents-list" hidden={!isSectionShown("agents-list")}>
        {isSectionShown("agents-list") ? <AgentsView /> : null}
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
      <section className="settings-group" data-settings-section="skills" hidden={!isSectionShown("skills")}>
        <h2>
          Skills
        </h2>
        {isSectionShown("skills") ? <SkillsList /> : null}
      </section>
      <section className="settings-group" data-settings-section="plugins" hidden={!isSectionShown("plugins")}>
        {isSectionShown("plugins") ? <PluginsSection /> : null}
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
