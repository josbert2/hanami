import type { ComponentType } from "react";
import "@/styles/settings-nav.css";
import {
  ArchiveIcon,
  BoxIcon,
  Brush2Icon,
  Chart2Icon,
  CloudConnectionIcon,
  ColorfilterIcon,
  CpuIcon,
  EmojiHappyIcon,
  Folder2Icon,
  HierarchyIcon,
  Home2Icon,
  InfoCircleIcon,
  KeyboardIcon,
  LampChargeIcon,
  LinkIcon,
  LockIcon,
  MagicpenIcon,
  MobileIcon,
  MonitorIcon,
  NotificationIcon,
  CopyIcon,
  ProfileCircleIcon,
  RoutingIcon,
  Setting2Icon,
  ShieldTickIcon,
  StarIcon,
} from "./settings-icons";

interface NavEntry {
  key: string;
  label: string;
  Icon: ComponentType;
}

interface Category {
  key: string;
  label: string;
  hint: string;
  Icon: ComponentType;
  items: NavEntry[];
}

// Mockup manual-20261121-1820-ajustes-orden, variante 2: seis categorías en un riel y, al lado, solo las secciones de
// la elegida. Las claves son las de data-settings-section: la paleta, el menú de perfil y Archivo las siguen usando.
const CATEGORIES: Category[] = [
  {
    key: "account",
    label: "Cuenta",
    hint: "Tu perfil, atajos y accesos",
    Icon: ProfileCircleIcon,
    items: [
      { key: "general", label: "General", Icon: Setting2Icon },
      { key: "keys", label: "Atajos", Icon: KeyboardIcon },
      { key: "vault", label: "Contraseñas", Icon: LockIcon },
      { key: "phone", label: "Teléfono", Icon: MobileIcon },
    ],
  },
  {
    key: "look",
    label: "Apariencia",
    hint: "Tema, colores y pantallas",
    Icon: Brush2Icon,
    items: [
      { key: "appearance", label: "Tema y colores", Icon: ColorfilterIcon },
      { key: "states", label: "Estados", Icon: LampChargeIcon },
      { key: "welcome-bg", label: "Inicio", Icon: Home2Icon },
      { key: "tabs-ember", label: "Pestañas", Icon: CopyIcon },
    ],
  },
  {
    key: "mochi",
    label: "Mochi",
    hint: "Tu asistente y cómo te avisa",
    Icon: EmojiHappyIcon,
    items: [
      { key: "mochi", label: "Mochi", Icon: EmojiHappyIcon },
      { key: "brain-mochi", label: "Cerebro de Mochi", Icon: MagicpenIcon },
      { key: "notifications", label: "Avisos y sonidos", Icon: NotificationIcon },
    ],
  },
  {
    key: "agents",
    label: "Agentes",
    hint: "Cómo piensan y trabajan tus sesiones",
    Icon: CpuIcon,
    items: [
      { key: "models", label: "Modelos", Icon: CpuIcon },
      { key: "connectors", label: "Conectores MCP", Icon: CloudConnectionIcon },
      { key: "director", label: "Director", Icon: RoutingIcon },
      { key: "skills", label: "Skills", Icon: BoxIcon },
      { key: "poteto", label: "Poteto", Icon: ShieldTickIcon },
      { key: "usage", label: "Uso", Icon: Chart2Icon },
    ],
  },
  {
    key: "projects",
    label: "Proyectos",
    hint: "Workspaces, repos y lo archivado",
    Icon: Folder2Icon,
    items: [
      { key: "workspaces", label: "Workspaces", Icon: MonitorIcon },
      { key: "git", label: "Control de versiones", Icon: HierarchyIcon },
      { key: "archive", label: "Archivo", Icon: ArchiveIcon },
    ],
  },
  {
    key: "integrations",
    label: "Integraciones",
    hint: "Servicios y apps conectadas",
    Icon: LinkIcon,
    items: [
      { key: "integrations", label: "Servicios", Icon: LinkIcon },
      { key: "micro-apps", label: "Micro apps", Icon: BoxIcon },
    ],
  },
];

// Novedades y Acerca de no son ajustes: van al pie del riel.
const FOOTER: NavEntry[] = [
  { key: "features", label: "Novedades", Icon: StarIcon },
  { key: "about", label: "Acerca de", Icon: InfoCircleIcon },
];

const categoryOf = (section: string) => CATEGORIES.find((category) => category.items.some((item) => item.key === section));

interface SettingsCategoryNavProps {
  section: string;
  isNavCurrent: (key: string) => boolean;
}

export const SettingsCategoryNav = ({ section, isNavCurrent }: SettingsCategoryNavProps) => {
  const footer = FOOTER.find((item) => item.key === section);
  const current = categoryOf(section);
  return (
    <>
      <nav className="settings-rail" aria-label="Categorías de ajustes">
        {CATEGORIES.map(({ key, label, Icon, items }) => (
          <button key={key} type="button" className="settings-rail-item" data-settings-jump={items[0]?.key} aria-current={current?.key === key}>
            <Icon />
            <span>{label}</span>
          </button>
        ))}
        <div className="settings-rail-foot">
          {FOOTER.map(({ key, label, Icon }) => (
            <button key={key} type="button" className="settings-rail-mini" data-settings-nav={key} aria-current={isNavCurrent(key)} aria-label={label} title={label}>
              <Icon />
            </button>
          ))}
        </div>
      </nav>
      <nav className="settings-nav" aria-label="Secciones de ajustes">
        <label className="settings-search">
          <svg viewBox="0 0 24 24" width="15" height="15">
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input id="settings-search" placeholder="Buscar" autoComplete="off" />
          <kbd>/</kbd>
        </label>
        <p className="settings-nav-title">{current?.label ?? footer?.label}</p>
        <p className="settings-nav-hint">{current?.hint ?? (footer?.key === "about" ? "Versión y créditos" : "Lo último que llegó")}</p>
        {/* Todas las secciones quedan en el DOM (las de otras categorías, ocultas): la paleta, el menú de perfil y
            Archivo abren una sección haciendo clic en su [data-settings-nav]. */}
        {CATEGORIES.flatMap((category) =>
          category.items.map(({ key, label, Icon }) => (
            <button key={key} type="button" className="settings-nav-item" data-settings-nav={key} aria-current={isNavCurrent(key)} hidden={category !== current}>
              <Icon />
              <span>{label}</span>
            </button>
          )),
        )}
      </nav>
    </>
  );
};
