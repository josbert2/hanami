import { useQuery } from "@tanstack/react-query";
import { type ComponentType, type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { syncStatusQuery } from "@/api/queries";
import { EdgeNotesSettingsCard } from "@/components/edgenotes/edgenotes-settings-card";
import { ChatBackdropCard } from "../appearance/chat-backdrop-card";
import { ArchiveIcon, BoxIcon, Brush2Icon, CloudConnectionIcon, CopyIcon, CpuIcon, EmojiHappyIcon, MonitorIcon, ProfileCircleIcon, Setting2Icon } from "../settings-icons";
import { SyncSettingsCard, syncStateLine } from "../sync-settings-card";
import { AfkSettingsCard } from "./afk/afk-settings-card";
import { AppUpdatePanel, AppVersionRow, BackendRow, RebuildRow, useAppUpdate } from "./app-status";
import { DatabaseCard, useDbStatus } from "./database-group";
import { ProfileBoard } from "./profile-board";
import { AutoArchiveCard, BotRoutinesCard, SessionBehaviorCard, WorkspaceDefaultsCard } from "./session-cards";
import { SettingsWorkspaces } from "./settings-workspaces";
import "@/styles/general-page.css";

// Ajustes → General, con el estilo de las referencias Plugins y Routines: título con ícono, filtro segmentado con
// cantidades, una franja de estado en chips y capítulos donde cada ajuste simple es su propia tarjeta.

type Group = "sessions" | "look" | "workspaces" | "data";

interface Chapter {
  id: string;
  group: Group;
  title: string;
  hint: string;
  Icon: ComponentType;
  body: ReactNode;
}

type Tone = "ok" | "warn" | "error" | undefined;

// Un chip de la franja de estado: punto de color, qué es y cómo está; un clic baja al capítulo con el detalle.
const StatusChip = ({ tone, label, value, jump }: { tone: Tone; label: string; value: string; jump: string }) => (
  <button type="button" className="gp-chip" data-tone={tone} onClick={() => document.getElementById(jump)?.scrollIntoView({ block: "start", behavior: "smooth" })}>
    <i aria-hidden="true" />
    <span>{label}</span>
    <b>{value}</b>
  </button>
);

const StatusStrip = ({ app }: { app: ReturnType<typeof useAppUpdate> }) => {
  const db = useDbStatus();
  const sync = useQuery(syncStatusQuery);
  const syncLine = sync.data?.configured ? syncStateLine(sync.data) : null;
  const syncTone: Tone = !syncLine ? undefined : syncLine.tone === "ok" ? "ok" : syncLine.tone === "error" ? "error" : syncLine.tone === "off" ? undefined : "warn";
  const syncValue = !sync.data ? "…" : !syncLine ? "Sin configurar" : ({ ok: "Al día", error: "Con error", off: "En pausa", busy: "Sincronizando", pending: `${sync.data.pending} pendientes` }[syncLine.tone] ?? "Al día");
  const update = app.info?.update;
  const appValue = !app.info ? "Navegador" : `${app.info.version}${update?.state === "available" ? " · hay una nueva" : ""}`;
  const appTone: Tone = !app.info ? undefined : update?.state === "available" || update?.state === "ready" ? "warn" : update?.state === "error" ? "error" : "ok";
  return (
    <div className="gp-strip" aria-label="Estado">
      <span className="gp-strip-label">Estado</span>
      <StatusChip tone={appTone} label="Hanami" value={appValue} jump="gp-dev" />
      <StatusChip tone={!db.data ? undefined : db.data.connected ? "ok" : "error"} label="MySQL" value={!db.data ? "…" : db.data.connected ? "Conectado" : "Sin conexión"} jump="gp-data" />
      <StatusChip tone={syncTone} label="Sync" value={syncValue} jump="gp-data" />
    </div>
  );
};

const GROUPS: { id: Group | "all"; label: string }[] = [
  { id: "all", label: "Todo" },
  { id: "sessions", label: "Sesiones" },
  { id: "look", label: "Pantalla" },
  { id: "workspaces", label: "Workspaces" },
  { id: "data", label: "Datos" },
];

const chaptersFor = (app: ReturnType<typeof useAppUpdate>): Chapter[] => [
  { id: "gp-defaults", group: "sessions", title: "Workspaces nuevos", hint: "Con qué modelo, esfuerzo y acceso nace cada workspace.", Icon: CpuIcon, body: <WorkspaceDefaultsCard /> },
  { id: "gp-sessions", group: "sessions", title: "Conversaciones", hint: "Cómo trabaja Claude en cada sesión y cuánto puede gastar.", Icon: Setting2Icon, body: <SessionBehaviorCard /> },
  { id: "gp-archive", group: "sessions", title: "Orden automático", hint: "Qué pasa solo a Archivadas para que la barra no se llene.", Icon: ArchiveIcon, body: <AutoArchiveCard /> },
  { id: "gp-bot-routines", group: "sessions", title: "Rutinas de los bots", hint: "Lo que cada bot hace solo, con qué modelo y a qué hora.", Icon: EmojiHappyIcon, body: <BotRoutinesCard /> },
  { id: "gp-backdrop", group: "look", title: "Fondo y bienvenida", hint: "La imagen detrás del chat y la pantalla al abrir la app.", Icon: Brush2Icon, body: <ChatBackdropCard /> },
  { id: "afk-section", group: "look", title: "Modo ausente", hint: "Lo que ves cuando dejas la PC un rato.", Icon: EmojiHappyIcon, body: <AfkSettingsCard /> },
  { id: "gp-edge-notes", group: "look", title: "Notas del borde", hint: "Notas rápidas que salen del costado de la pantalla.", Icon: CopyIcon, body: <EdgeNotesSettingsCard /> },
  { id: "gp-workspaces", group: "workspaces", title: "Tus workspaces", hint: "Nombre, grupo, modelo y color de cada uno.", Icon: MonitorIcon, body: <SettingsWorkspaces /> },
  {
    id: "profile-board-section", group: "workspaces",
    title: "Workspaces por perfil",
    hint: "Arrastra un workspace a otro perfil para moverlo. Con Alt lo compartes y queda en los dos.",
    Icon: ProfileCircleIcon,
    body: <ProfileBoard />,
  },
  {
    id: "gp-data", group: "data",
    title: "Datos y sincronización",
    hint: "Dónde se guarda todo y cómo pasa a tus otras PCs.",
    Icon: CloudConnectionIcon,
    body: (
      <>
        <DatabaseCard />
        <SyncSettingsCard />
      </>
    ),
  },
  {
    id: "gp-dev",
    group: "data",
    title: "Aplicación",
    hint: "La versión instalada, dónde corre el backend y cómo se recompila la interfaz.",
    Icon: BoxIcon,
    body: (
      <div className="settings-card gp-rows">
        <AppVersionRow app={app} />
        <BackendRow />
        <RebuildRow />
      </div>
    ),
  },
];

// El capítulo cuyo título ya pasó la parte de arriba del área con scroll; al fondo, el último.
const useActiveChapter = (rootRef: RefObject<HTMLElement | null>, ids: string[], isShown: boolean) => {
  const [active, setActive] = useState(ids[0] ?? "");
  const key = ids.join(",");
  useEffect(() => {
    const scroller = rootRef.current?.closest<HTMLElement>(".settings-inner");
    const list = key.split(",");
    if (!isShown || !scroller) return;
    const update = () => {
      const top = scroller.getBoundingClientRect().top + 120;
      let current = list[0] ?? "";
      for (const id of list) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= top) current = id;
      }
      if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4) current = list.at(-1) ?? current;
      setActive(current);
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    return () => scroller.removeEventListener("scroll", update);
  }, [rootRef, key, isShown]);
  return active;
};

export const GeneralPage = ({ isShown }: { isShown: boolean }) => {
  const app = useAppUpdate();
  const [group, setGroup] = useState<Group | "all">("all");
  const CHAPTERS = chaptersFor(app);
  const shown = CHAPTERS.filter((chapter) => group === "all" || chapter.group === group);
  const rootRef = useRef<HTMLElement>(null);
  const active = useActiveChapter(rootRef, shown.map((chapter) => chapter.id), isShown);

  return (
    <section ref={rootRef} className="settings-group gp" data-settings-section="general" hidden={!isShown}>
      <header className="gp-head">
        <span className="gp-head-icon">
          <Setting2Icon />
        </span>
        <h1>General</h1>
      </header>
      <div className="gp-segments" role="tablist" aria-label="Filtrar ajustes">
        {GROUPS.map((entry) => (
          <button key={entry.id} type="button" role="tab" aria-selected={group === entry.id} onClick={() => setGroup(entry.id)}>
            {entry.label}
            <small>{entry.id === "all" ? CHAPTERS.length : CHAPTERS.filter((chapter) => chapter.group === entry.id).length}</small>
          </button>
        ))}
      </div>
      <StatusStrip app={app} />
      <AppUpdatePanel app={app} />
      <div className="gp-layout">
        <div className="gp-main">
          {shown.map(({ id, title, hint, Icon, body }) => (
            <section key={id} id={id} className="gp-chapter" aria-labelledby={`${id}-title`}>
              <div className="gp-chapter-head">
                <span className="gp-chapter-icon">
                  <Icon />
                </span>
                <div>
                  <h2 id={`${id}-title`}>{title}</h2>
                  <p>{hint}</p>
                </div>
              </div>
              {body}
            </section>
          ))}
        </div>
        <nav className="gp-toc" aria-label="En esta página">
          <p>En esta página</p>
          <ol>
            {shown.map((chapter) => (
              <li key={chapter.id}>
                <a
                  href={`#${chapter.id}`}
                  aria-current={active === chapter.id ? "location" : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    document.getElementById(chapter.id)?.scrollIntoView({ block: "start", behavior: "smooth" });
                  }}
                >
                  {chapter.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </section>
  );
};
