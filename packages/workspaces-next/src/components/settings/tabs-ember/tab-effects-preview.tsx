import { TabBeam } from "@/components/thread/tab-beam";
import type { SessionTabStatus } from "@/components/thread/use-session-tab-statuses";

const SAMPLES: { status: SessionTabStatus; title: string; isUnread?: boolean }[] = [
  { status: "working", title: "Trabajando" },
  { status: "approval", title: "Espera permiso" },
  { status: "unread", title: "Terminó", isUnread: true },
  { status: "error", title: "Falló" },
];

// Ajustes → Pestañas → Efectos: a sample strip with one tab per state, drawn with the real tab classes and effects, so
// what you pick here is what the bar shows.
export const TabEffectsPreview = () => (
  <div className="tab-effects-preview" aria-hidden="true">
    <div className="tabbar-tabs">
      {SAMPLES.map((sample) => (
        <div key={sample.status} className={`tabbar-tab${sample.isUnread ? " is-unread" : ""}`}>
          <span className="tabbar-hover" />
          <TabBeam status={sample.status} />
          <span className="tabbar-title">{sample.title}</span>
        </div>
      ))}
    </div>
  </div>
);
