import type { ReactNode } from "react";
import { composerSetting } from "@/components/side-panel/utils/composer-setting";

export const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const since = (at: number) => {
  const minutes = Math.round((Date.now() - at) / 60_000);
  if (minutes < 1) return "recién";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return new Date(at).toLocaleDateString("es", { day: "numeric", month: "short" });
};

export const isLiveState = (state: string | null) => state === "working" || state === "approval";

export const runOptions = () => ({ model: composerSetting("model") || undefined, effort: composerSetting("effort") || undefined, access: composerSetting("access") || undefined });

export const CloseIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const CardHead = ({ icon, title, detail, isAccent, children }: { icon: ReactNode; title: string; detail: string; isAccent?: boolean; children?: ReactNode }) => (
  <header className="pt-head">
    <span className={isAccent ? "pt-head-icon is-accent" : "pt-head-icon"} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="18" height="18">
        {icon}
      </svg>
    </span>
    <div>
      <h3>{title}</h3>
      <p>{detail}</p>
    </div>
    {children}
  </header>
);

export const SwitchRow = ({ isOn, title, detail, onToggle }: { isOn: boolean; title: string; detail: string; onToggle: () => void }) => (
  <button type="button" className="pt-switch-row" role="switch" aria-checked={isOn} onClick={onToggle}>
    <span className="pt-switch" aria-hidden="true" />
    <span>
      <b>{title}</b>
      <span className="pt-dim">{detail}</span>
    </span>
  </button>
);
