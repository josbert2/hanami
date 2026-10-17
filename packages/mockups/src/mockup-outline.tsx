import type { MockupInfo } from "./types";
import { setPref, usePref } from "./prefs-store";
import { relativeTime } from "./time";

// Whether each card is open, remembered with the app's preferences.
const OUTLINE_OPEN_KEY = "outlineOpen";
const TIMELINE_OPEN_KEY = "timelineOpen";

// A card's title row: tapping it folds or unfolds the card.
const CardHead = ({ title, count, isOpen, onToggle }: { title: string; count?: number; isOpen: boolean; onToggle: () => void }) => (
  <button type="button" className="drawer-head side-card-head" aria-expanded={isOpen} onClick={onToggle}>
    <span>{title}</span>
    {count !== undefined ? <em>{count}</em> : null}
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  </button>
);

// Words that make a frame a state of a variant (its loading, empty or error view) rather than a variant of its own.
const STATE_WORDS = /^(carga|cargando|vac[ií]o|error|filtrad|activ|[eé]xito|deshabilitad|hover|foco|seleccionad|sin |abierto|cerrado|lleno|validaci)/i;

interface FrameGroup {
  title: string;
  items: { label: string; name: string; parent?: string }[];
}

// The mockup's frames sorted into what was made: the current screen («Antes»), the variants, and each variant's states.
const groupFrames = (labels: string[]): FrameGroup[] => {
  const before: FrameGroup["items"] = [];
  const variants: FrameGroup["items"] = [];
  const states: FrameGroup["items"] = [];
  for (const label of labels) {
    const [head = label, ...rest] = label.split(" · ");
    const tail = rest.join(" · ");
    if (/^antes/i.test(head)) before.push({ label, name: tail || head });
    else if (STATE_WORDS.test(tail) || STATE_WORDS.test(head)) states.push({ label, name: STATE_WORDS.test(tail) ? tail : label, parent: STATE_WORDS.test(tail) ? head : undefined });
    else variants.push({ label, name: label });
  }
  return [
    { title: "Antes", items: before },
    { title: "Variantes", items: variants },
    { title: "Estados", items: states },
  ].filter((group) => group.items.length);
};

// Under Recientes, for the open mockup: what it contains by category (a click selects that artboard) and its timeline —
// created, each saved version with its reason (a click opens it) and the last edit.
export const MockupOutline = ({ frames, selected, onSelect, info, version, onPickVersion }: {
  frames: string[];
  selected: string | null;
  onSelect: (label: string | null) => void;
  info: MockupInfo | undefined;
  version: number | null;
  onPickVersion: (version: number | null) => void;
}) => {
  const groups = groupFrames(frames);
  const isOutlineOpen = usePref<boolean>(OUTLINE_OPEN_KEY, true);
  const isTimelineOpen = usePref<boolean>(TIMELINE_OPEN_KEY, true);
  const versions = [...(info?.versions ?? [])].sort((a, b) => b.savedAt - a.savedAt);
  return (
    <>
      {groups.length ? (
        <section className="float side-card outline" aria-label="En este mockup">
          <CardHead title="En este mockup" count={frames.length} isOpen={isOutlineOpen} onToggle={() => setPref(OUTLINE_OPEN_KEY, !isOutlineOpen)} />
          <div className={`side-card-body${isOutlineOpen ? "" : " is-closed"}`} aria-hidden={!isOutlineOpen || undefined}>
          <div>
          {groups.map((group) => (
            <div key={group.title} className="outline-group">
              <span className="outline-title">
                {group.title} <em>{group.items.length}</em>
              </span>
              {group.items.map((item) => (
                <button key={item.label} type="button" className="outline-item" aria-current={item.label === selected || undefined} onClick={() => onSelect(item.label === selected ? null : item.label)}>
                  <span className="outline-name">{item.name}</span>
                  {item.parent ? <span className="outline-parent">{item.parent}</span> : null}
                </button>
              ))}
            </div>
          ))}
          </div>
          </div>
        </section>
      ) : null}
      {info ? (
        <section className="float side-card timeline" aria-label="Línea de tiempo">
          <CardHead title="Línea de tiempo" count={versions.length + 2} isOpen={isTimelineOpen} onToggle={() => setPref(TIMELINE_OPEN_KEY, !isTimelineOpen)} />
          <div className={`side-card-body${isTimelineOpen ? "" : " is-closed"}`} aria-hidden={!isTimelineOpen || undefined}>
          <ol>
            <li>
              <button type="button" className="timeline-item" aria-current={version === null || undefined} onClick={() => onPickVersion(null)}>
                <i className="is-now" />
                <span>Actual</span>
                <time>{relativeTime(info.updatedAt)}</time>
              </button>
            </li>
            {versions.map((item) => (
              <li key={item.version}>
                <button type="button" className="timeline-item" aria-current={version === item.version || undefined} onClick={() => onPickVersion(item.version)} title={item.reason}>
                  <i />
                  <span>
                    v{item.version} · {item.reason || "Versión guardada"}
                  </span>
                  <time>{relativeTime(item.savedAt)}</time>
                </button>
              </li>
            ))}
            <li>
              <span className="timeline-item is-static">
                <i className="is-start" />
                <span>Creado</span>
                <time>{relativeTime(info.createdAt)}</time>
              </span>
            </li>
          </ol>
          </div>
        </section>
      ) : null}
    </>
  );
};
