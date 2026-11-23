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
  PuzzleIcon,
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
export const SETTINGS_CATEGORIES: Category[] = [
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
      { key: "agents-list", label: "Agentes", Icon: ProfileCircleIcon },
      { key: "models", label: "Modelos", Icon: CpuIcon },
      { key: "connectors", label: "Conectores MCP", Icon: CloudConnectionIcon },
      { key: "director", label: "Director", Icon: RoutingIcon },
      { key: "skills", label: "Skills", Icon: BoxIcon },
      { key: "plugins", label: "Plugins", Icon: PuzzleIcon },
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
export const SETTINGS_FOOTER: NavEntry[] = [
  { key: "features", label: "Novedades", Icon: StarIcon },
  { key: "about", label: "Acerca de", Icon: InfoCircleIcon },
];

interface SettingsCategoryNavProps {
  section: string;
  isNavCurrent: (key: string) => boolean;
}

export const SettingsCategoryNav = ({ isNavCurrent }: SettingsCategoryNavProps) => (
  <nav className="settings-nav is-list" aria-label="Secciones de ajustes">
    {/* Abre el buscador de opciones (settings-search-dialog.tsx); ya no filtra el contenido. */}
    <button type="button" className="settings-search" id="settings-search" data-settings-search>
      <svg viewBox="0 0 24 24" width="15" height="15">
        <circle cx="11" cy="11" r="7" />
        <path d="m21 21-4.3-4.3" />
      </svg>
      <span>Buscar</span>
      <kbd>/</kbd>
    </button>
    {/* Variante 1 del mockup manual-20261121-2308-ajustes-orden: todas las secciones en una sola lista, agrupadas
        por categoría. La paleta, el menú de perfil y Archivo abren una sección con clic en su [data-settings-nav]. */}
    {[...SETTINGS_CATEGORIES, { key: "more", label: "", items: SETTINGS_FOOTER }].map((category) => (
      <div className="settings-nav-group" key={category.key}>
        {category.label ? <p className="settings-nav-group-label">{category.label}</p> : null}
        {category.items.map(({ key, label, Icon }) => (
          <button key={key} type="button" className="settings-nav-item" data-settings-nav={key} aria-current={isNavCurrent(key)}>
            <Icon />
            <span>{label}</span>
          </button>
        ))}
      </div>
    ))}
  </nav>
);

/** Migas de Ajustes: Ajustes › categoría › sección. Cada miga abre su sección con data-settings-jump (settings-view). */
export const SettingsCrumbs = ({ section }: { section: string }) => {
  const category = SETTINGS_CATEGORIES.find((entry) => entry.items.some((item) => item.key === section));
  const current = [...SETTINGS_CATEGORIES.flatMap((entry) => entry.items), ...SETTINGS_FOOTER].find((item) => item.key === section);
  const first = SETTINGS_CATEGORIES[0]?.items[0]?.key;
  return (
    <nav className="settings-crumbs" aria-label="Ruta">
      <ol>
        <li>
          <button type="button" data-settings-jump={first}>
            Ajustes
          </button>
        </li>
        {category ? (
          <li>
            <button type="button" data-settings-jump={category.items[0]?.key} title={category.hint}>
              {category.label}
            </button>
          </li>
        ) : null}
        {current ? (
          <li>
            <span aria-current="page">{current.label}</span>
          </li>
        ) : null}
      </ol>
    </nav>
  );
};
