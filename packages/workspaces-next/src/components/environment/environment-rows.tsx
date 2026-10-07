import type { ReactNode } from "react";
import { ChevronDownIcon } from "./environment-icons";

interface InfoRowProps {
  icon: ReactNode;
  label: ReactNode;
  meta?: ReactNode;
  title?: string;
  isDisabled?: boolean;
  trailing?: ReactNode;
}

// An informative row: icon, text and a gray label on the right; nothing to click.
export const InfoRow = ({ icon, label, meta, title, isDisabled = false, trailing }: InfoRowProps) => (
  <div className={`env-row is-info${isDisabled ? " is-disabled" : ""}`} title={title}>
    <span className="env-row-icon">{icon}</span>
    <span className="env-row-label">{label}</span>
    {meta ? <span className="env-row-meta">{meta}</span> : null}
    {trailing}
  </div>
);

interface ActionRowProps extends Omit<InfoRowProps, "trailing"> {
  onClick: () => void;
  isBusy?: boolean;
  id?: string;
}

export const ActionRow = ({ icon, label, meta, title, isDisabled = false, isBusy = false, onClick, id }: ActionRowProps) => (
  <button
    type="button"
    id={id}
    className={`env-row is-action${isDisabled ? " is-disabled" : ""}`}
    aria-disabled={isDisabled || undefined}
    aria-busy={isBusy || undefined}
    data-tip={title}
    onClick={isDisabled || isBusy ? undefined : onClick}
  >
    <span className="env-row-icon">{icon}</span>
    <span className="env-row-label">{label}</span>
    {meta ? <span className="env-row-meta">{meta}</span> : null}
  </button>
);

interface SplitRowProps extends ActionRowProps {
  menuLabel: string;
  isMenuOpen: boolean;
  isMenuDisabled?: boolean;
  onMenu: () => void;
  menu?: ReactNode;
}

// The main action, a 1px divider and a chevron that opens the row's menu (rendered under the row).
export const SplitRow = ({ id, icon, label, meta, title, isDisabled = false, isBusy = false, onClick, menuLabel, isMenuOpen, isMenuDisabled = false, onMenu, menu }: SplitRowProps) => (
  <div className={`env-split${isDisabled ? " is-disabled" : ""}${isMenuOpen ? " is-menu-open" : ""}`}>
    <button
      type="button"
      id={id}
      className="env-row is-action env-split-main"
      aria-disabled={isDisabled || undefined}
      aria-busy={isBusy || undefined}
      data-tip={title}
      onClick={isDisabled || isBusy ? undefined : onClick}
    >
      <span className="env-row-icon">{icon}</span>
      <span className="env-row-label">{label}</span>
      {meta ? <span className="env-row-meta">{meta}</span> : null}
    </button>
    <span className="env-split-sep" aria-hidden="true" />
    <button
      type="button"
      className="env-split-caret"
      aria-label={menuLabel}
      aria-haspopup="menu"
      aria-expanded={isMenuOpen}
      aria-disabled={isMenuDisabled || undefined}
      data-tip={menuLabel}
      onClick={isMenuDisabled ? undefined : onMenu}
    >
      <ChevronDownIcon />
    </button>
    {isMenuOpen && menu ? menu : null}
  </div>
);

interface MenuItemProps {
  icon?: ReactNode;
  label: ReactNode;
  meta?: ReactNode;
  isChecked?: boolean;
  isDisabled?: boolean;
  title?: string;
  onSelect: () => void;
}

export const MenuItem = ({ icon, label, meta, isChecked = false, isDisabled = false, title, onSelect }: MenuItemProps) => (
  <button
    type="button"
    role="menuitem"
    className={`env-menu-item${isChecked ? " is-checked" : ""}`}
    aria-disabled={isDisabled || undefined}
    data-tip={title}
    onClick={isDisabled ? undefined : onSelect}
  >
    <span className="env-menu-icon">{icon}</span>
    <span className="env-menu-label">{label}</span>
    {meta ? <span className="env-menu-meta">{meta}</span> : null}
  </button>
);
