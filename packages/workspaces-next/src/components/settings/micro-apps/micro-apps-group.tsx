import type { AppearanceGroupProps } from "@/components/settings/appearance/appearance-group-props";
import { useGoToView } from "@/hooks/use-go-to-view";
import { MICRO_APPS } from "./micro-apps-constants";

export const MicroAppsGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const goToView = useGoToView();
  return (
  <section className="settings-group" data-settings-section="micro-apps" hidden={!isSectionShown("micro-apps")}>
    <h2>Micro apps</h2>
    <p className="settings-hint">Apps aparte de la suite Mochi. Cada una tiene su propio repo.</p>
    <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-[14px]">
      {MICRO_APPS.map((app) => (
        <article className="settings-card flex flex-col overflow-hidden" key={app.id}>
          <div className="relative grid aspect-[16/9] place-items-center" style={{ background: app.cover }}>
            <img src={app.iconUrl} alt="" className="size-[72px] rounded-[18px] shadow-[0_12px_32px_rgba(0,0,0,0.45)]" />
            <span className="settings-tag absolute top-[10px] right-[10px] m-0 bg-black/35 text-white backdrop-blur">{app.platforms}</span>
          </div>
          <div className="flex flex-1 flex-col gap-[6px] p-[16px]">
            <div className="flex items-center gap-[8px]">
              <img src={app.iconUrl} alt="" className="size-[22px] rounded-[6px]" />
              <span className="text-[14px] font-semibold">{app.name}</span>
              <span className="settings-tag m-0">{`v${app.version}`}</span>
            </div>
            <div className="text-[12.5px] text-[var(--ink-2)]">{app.tagline}</div>
            <div className="settings-hint m-0 flex-1">{app.description}</div>
            <div className="mt-[10px] flex gap-[8px]">
              {app.view ? (
                <button type="button" className="primary inline-flex h-[32px] flex-1 items-center justify-center text-[13px]" onClick={() => app.view && void goToView(app.view)}>
                  Abrir
                </button>
              ) : app.webUrl ? (
                <a className="primary inline-flex h-[32px] flex-1 items-center justify-center text-[13px] no-underline" href={app.webUrl} target="_blank" rel="noopener">
                  Abrir
                </a>
              ) : app.downloadUrl ? (
                <a className="primary inline-flex h-[32px] flex-1 items-center justify-center text-[13px] no-underline" href={app.downloadUrl} target="_blank" rel="noopener">
                  Descargar
                </a>
              ) : (
                <span className="settings-hint m-0 flex-1 self-center">Todavía sin instalador</span>
              )}
              {app.repoUrl && (
                <a className="ghost inline-flex items-center justify-center no-underline" href={app.repoUrl} target="_blank" rel="noopener">
                  Ver repo
                </a>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
  </section>
  );
};
