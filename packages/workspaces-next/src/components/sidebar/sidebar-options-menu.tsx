import { useQuery } from "@tanstack/react-query";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { CategoryIcon, ChatIcon, ChevronIcon, SettingsLinesIcon } from "@/components/bots/bot-icons";
import { appearanceNumber, appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { ARCHIVE_IDLE_DEFAULT, ARCHIVE_IDLE_OPTIONS, AUTO_ARCHIVE_OPTIONS } from "@/components/settings/general/general-constants";
import { serverSettingsQuery } from "@/components/settings/general/general-queries";
import { useSaveServerSettings } from "@/components/settings/general/use-save-server-settings";

export const CHATS_MAX_AGE_OPTIONS = [
  { value: "0", label: "Nunca" },
  { value: "1", label: "Tras 1 día" },
  { value: "3", label: "Tras 3 días" },
  { value: "7", label: "Tras 7 días" },
  { value: "30", label: "Tras 30 días" },
];

type SubId = "chatsAge" | "sessions" | "workspaces";
interface Choice {
  value: string;
  label: string;
}

// «Opciones de la barra» en el encabezado «Workspaces», con el mismo menú que «Opciones de bots»: la vista, cuándo se
// esconde o archiva lo que no se usa (los mismos ajustes de Ajustes → General) y lo que muestra cada fila.
export const SidebarOptionsMenu = () => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const settings = useQuery(serverSettingsQuery);
  const saveSettings = useSaveServerSettings();
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [openSub, setOpenSub] = useState<SubId | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    setAnchor(null);
    setOpenSub(null);
  };
  useEffect(() => {
    if (!anchor) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node && rootRef.current?.contains(event.target))) close();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [anchor]);

  const view = appearanceText(values, "sidebarView");
  const idleHours = String(settings.data?.archiveIdleHours ?? ARCHIVE_IDLE_DEFAULT);
  const workspaceIdleOptions = ARCHIVE_IDLE_OPTIONS.map((option) => ({ value: String(option.value), label: option.label }));

  const Sub = ({ id, label, options, value, onPick }: { id: SubId; label: string; options: Choice[]; value: string; onPick: (value: string) => void }) => (
    <div className="bots-menu-sub">
      <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={openSub === id} className="bots-menu-item" onClick={() => setOpenSub(openSub === id ? null : id)} onPointerEnter={() => setOpenSub(id)}>
        <span>{label}</span>
        <em>{options.find((option) => option.value === value)?.label ?? value}</em>
        <ChevronIcon />
      </button>
      {openSub === id ? (
        <div className="bots-menu is-sub" role="menu" aria-label={label}>
          {options.map((option) => (
            <button key={option.value} type="button" role="menuitemradio" aria-checked={option.value === value} className="bots-menu-item is-radio" onClick={() => { onPick(option.value); setOpenSub(null); }}>
              <span className="bots-menu-dot" aria-hidden="true" />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
  const Toggle = ({ label, isOn, onToggle }: { label: string; isOn: boolean; onToggle: () => void }) => (
    <button type="button" role="menuitemcheckbox" aria-checked={isOn} className="bots-menu-item" onClick={onToggle} onPointerEnter={() => setOpenSub(null)}>
      <span>{label}</span>
      <span className="bots-menu-switch" aria-hidden="true" />
    </button>
  );
  const ViewItem = ({ id, Icon, label }: { id: string; Icon: () => ReactNode; label: string }) => (
    <button type="button" role="menuitemradio" aria-checked={view === id} className="bots-menu-item" onClick={() => setAppearance({ sidebarView: id })} onPointerEnter={() => setOpenSub(null)}>
      <Icon />
      <span>{label}</span>
      {view === id ? <span className="bots-menu-dot is-on" aria-hidden="true" /> : null}
    </button>
  );

  return (
    <div className="bots-menu-root" ref={rootRef}>
      <button ref={buttonRef} type="button" className="bots-strip-options is-settings" aria-label="Opciones de la barra" aria-haspopup="menu" aria-expanded={Boolean(anchor)} data-tip="Opciones de la barra" onClick={() => (anchor ? close() : setAnchor(buttonRef.current?.getBoundingClientRect() ?? null))}>
        <SettingsLinesIcon />
      </button>
      {anchor ? (
        <div className="bots-menu sidebar-options-menu" role="menu" aria-label="Opciones de la barra" style={{ top: anchor.top, left: (buttonRef.current?.closest(".sidebar")?.getBoundingClientRect().right ?? anchor.right) + 8 } as CSSProperties}>
          <p className="bots-menu-label">Vista</p>
          <ViewItem id="workspaces" Icon={CategoryIcon} label="Por workspace" />
          <ViewItem id="chats" Icon={ChatIcon} label="Chats sueltos" />
          <hr />
          {view === "chats" ? (
            <>
              <p className="bots-menu-label">Ocultar si no se usan</p>
              <Sub id="chatsAge" label="Chats" options={CHATS_MAX_AGE_OPTIONS} value={String(appearanceNumber(values, "chatsMaxAgeDays"))} onPick={(value) => setAppearance({ chatsMaxAgeDays: Number(value) })} />
            </>
          ) : null}
          <p className="bots-menu-label">Archivar si no se usan</p>
          <Sub id="sessions" label="Sesiones" options={AUTO_ARCHIVE_OPTIONS} value={String(appearanceNumber(values, "autoArchiveDays"))} onPick={(value) => setAppearance({ autoArchiveDays: Number(value) })} />
          <Sub id="workspaces" label="Workspaces" options={workspaceIdleOptions} value={idleHours} onPick={(value) => saveSettings.mutate({ archiveIdleHours: Number(value) })} />
          <Toggle label="Al mergear o cerrar su PR" isOn={appearanceText(values, "archiveOnMerge") !== "off"} onToggle={() => setAppearance({ archiveOnMerge: appearanceText(values, "archiveOnMerge") !== "off" ? "off" : "on" })} />
          <hr />
          <p className="bots-menu-label">Filas</p>
          {view === "chats" ? (
            <Toggle label="Favicon del proyecto" isOn={appearanceText(values, "chatsFavicon") !== "off"} onToggle={() => setAppearance({ chatsFavicon: appearanceText(values, "chatsFavicon") !== "off" ? "off" : "on" })} />
          ) : (
            <Toggle label="Agrupar por categoría" isOn={values.grouping !== "off"} onToggle={() => setAppearance({ grouping: values.grouping !== "off" ? "off" : "on" })} />
          )}
        </div>
      ) : null}
    </div>
  );
};
