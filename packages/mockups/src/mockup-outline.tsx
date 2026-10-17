import type { MockupInfo } from "./types";
import { relativeTime } from "./time";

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
  const versions = [...(info?.versions ?? [])].sort((a, b) => b.savedAt - a.savedAt);
  return (
    <>
      {groups.length ? (
        <section className="float side-card outline" aria-label="En este mockup">
          <div className="drawer-head">
            <span>En este mockup</span>
            <em>{frames.length}</em>
          </div>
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
        </section>
      ) : null}
      {info ? (
        <section className="float side-card timeline" aria-label="Línea de tiempo">
          <div className="drawer-head">
            <span>Línea de tiempo</span>
          </div>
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
        </section>
      ) : null}
    </>
  );
};
