import { type ReactNode, useMemo } from "react";

export interface VaultNote {
  name: string;
  folder: string;
  tipo: string;
  text: string;
  links: string[];
  updatedAt: number;
}

interface GraphNode {
  name: string;
  folder: string;
  x: number;
  y: number;
  degree: number;
}

const WIDTH = 1000;
const HEIGHT = 620;
const ITERATIONS = 260;
// Only the best-linked notes get a label up front; the rest show theirs when picked, linked to the pick, or searched.
const LABELLED_TOP = 8;
const FOLDER_LABELS: Record<string, string> = { index: "Proyecto", bugs: "Lecciones", features: "Archivos", runs: "Corridas", decisions: "Decisiones", glossary: "Glosario" };
export const FOLDER_ORDER = ["index", "features", "bugs", "decisions", "glossary", "runs"];
export const folderLabel = (folder: string) => FOLDER_LABELS[folder] ?? folder;

// Fruchterman–Reingold: nodes repel, links pull; a seeded start (by name) keeps the picture stable between renders.
const layout = (notes: readonly VaultNote[]) => {
  const names = new Set(notes.map((note) => note.name));
  const edges = notes.flatMap((note) => note.links.filter((link) => names.has(link) && link !== note.name).map((link) => [note.name, link] as const));
  const degree = new Map<string, number>();
  for (const [from, to] of edges) {
    degree.set(from, (degree.get(from) ?? 0) + 1);
    degree.set(to, (degree.get(to) ?? 0) + 1);
  }
  const seed = (text: string) => [...text].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 9973, 7) / 9973;
  const nodes: GraphNode[] = notes.map((note) => ({ name: note.name, folder: note.folder, x: seed(note.name) * WIDTH, y: seed(`${note.name}·`) * HEIGHT, degree: degree.get(note.name) ?? 0 }));
  const byName = new Map(nodes.map((node) => [node.name, node]));
  const ideal = Math.sqrt((WIDTH * HEIGHT) / Math.max(1, nodes.length)) * 0.75;
  for (let step = 0; step < ITERATIONS; step++) {
    const temperature = (WIDTH / 10) * (1 - step / ITERATIONS);
    const shift = new Map(nodes.map((node) => [node.name, { x: 0, y: 0 }]));
    for (const first of nodes) {
      for (const second of nodes) {
        if (first === second) continue;
        const deltaX = first.x - second.x;
        const deltaY = first.y - second.y;
        const distance = Math.max(0.01, Math.hypot(deltaX, deltaY));
        const force = (ideal * ideal) / distance;
        const move = shift.get(first.name);
        if (move) {
          move.x += (deltaX / distance) * force;
          move.y += (deltaY / distance) * force;
        }
      }
    }
    for (const [from, to] of edges) {
      const source = byName.get(from);
      const target = byName.get(to);
      if (!source || !target) continue;
      const deltaX = source.x - target.x;
      const deltaY = source.y - target.y;
      const distance = Math.max(0.01, Math.hypot(deltaX, deltaY));
      const force = (distance * distance) / ideal;
      const sourceMove = shift.get(from);
      const targetMove = shift.get(to);
      if (sourceMove && targetMove) {
        sourceMove.x -= (deltaX / distance) * force;
        sourceMove.y -= (deltaY / distance) * force;
        targetMove.x += (deltaX / distance) * force;
        targetMove.y += (deltaY / distance) * force;
      }
    }
    for (const node of nodes) {
      const move = shift.get(node.name);
      if (!move) continue;
      const length = Math.max(0.01, Math.hypot(move.x, move.y));
      node.x = Math.min(WIDTH - 30, Math.max(30, node.x + (move.x / length) * Math.min(length, temperature)));
      node.y = Math.min(HEIGHT - 24, Math.max(24, node.y + (move.y / length) * Math.min(length, temperature)));
    }
  }
  return { nodes, edges, byName };
};

// The vault as Obsidian draws it: every note a dot (sized by its links, colored by its folder), every [[link]] a line.
export const DirectorGraph = ({ notes, selected, query, onSelect }: { notes: readonly VaultNote[]; selected: string | null; query: string; onSelect: (name: string) => void }) => {
  const { nodes, edges, byName } = useMemo(() => layout(notes), [notes]);
  const neighbours = new Set(selected ? edges.flatMap(([from, to]) => (from === selected ? [to] : to === selected ? [from] : [])) : []);
  const matches = (name: string) => !query || name.toLowerCase().includes(query.toLowerCase());
  const topLinked = new Set([...nodes].sort((first, second) => second.degree - first.degree).slice(0, LABELLED_TOP).map((node) => node.name));
  const showsNeighbours = neighbours.size <= LABELLED_TOP;
  const label = (node: GraphNode): ReactNode =>
    node.name === selected || (showsNeighbours && neighbours.has(node.name)) || (query ? matches(node.name) : !selected && topLinked.has(node.name)) ? node.name : null;
  return (
    <svg className="dv-graph" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Grafo del vault">
      {edges.map(([from, to]) => {
        const source = byName.get(from);
        const target = byName.get(to);
        if (!source || !target) return null;
        const isLit = selected !== null && (from === selected || to === selected);
        return <line key={`${from}→${to}`} className={`dv-edge${isLit ? " is-lit" : ""}`} x1={source.x} y1={source.y} x2={target.x} y2={target.y} />;
      })}
      {nodes.map((node) => {
        const radius = 4 + Math.min(10, node.degree * 1.4);
        const isDim = (selected !== null && node.name !== selected && !neighbours.has(node.name)) || !matches(node.name);
        return (
          <g key={node.name} className={`dv-node is-${node.folder}${node.name === selected ? " is-sel" : ""}${isDim ? " is-dim" : ""}`} transform={`translate(${node.x} ${node.y})`} onClick={() => onSelect(node.name)}>
            <circle r={radius} />
            <title>{`${folderLabel(node.folder)} · ${node.name}`}</title>
            {label(node) ? (
              <text y={radius + 13} textAnchor="middle">
                {label(node)}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
};

// A note, Obsidian-style: headings, lists, bold, code and [[links]] you can follow; and who links here.
export const DirectorNote = ({ note, notes, onOpen }: { note: VaultNote; notes: readonly VaultNote[]; onOpen: (name: string) => void }) => {
  const names = new Set(notes.map((candidate) => candidate.name));
  const backlinks = notes.filter((candidate) => candidate.name !== note.name && candidate.links.includes(note.name));
  const body = note.text.replace(/^---\n[\s\S]*?\n---\n?/, "");
  const inline = (text: string, keyPrefix: string): ReactNode[] =>
    text.split(/(\[\[[^\]]+\]\]|\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
      const key = `${keyPrefix}-${index}`;
      const link = /^\[\[([^\]|#]+)(?:[#|]([^\]]*))?\]\]$/.exec(part);
      if (link) {
        const target = (link[1] ?? "").trim();
        return names.has(target) ? (
          <button key={key} type="button" className="dv-wikilink" onClick={() => onOpen(target)}>
            {link[2] || target}
          </button>
        ) : (
          <span key={key} className="dv-wikilink is-missing" title="Esta nota todavía no existe">
            {link[2] || target}
          </span>
        );
      }
      if (/^\*\*[^*]+\*\*$/.test(part)) return <b key={key}>{part.slice(2, -2)}</b>;
      if (/^`[^`]+`$/.test(part)) return <code key={key}>{part.slice(1, -1)}</code>;
      return part;
    });
  return (
    <div className="dv-note">
      <div className="dv-note-head">
        <span className={`dv-note-kind is-${note.folder}`}>{folderLabel(note.folder)}</span>
        <span className="dv-dim dv-num">{new Date(note.updatedAt).toLocaleDateString("es", { day: "numeric", month: "short" })}</span>
      </div>
      <div className="dv-note-body">
        {body.split("\n").map((line, index) => {
          const key = `line-${index}`;
          if (!line.trim()) return null;
          const heading = /^(#{1,6})\s+(.+)$/.exec(line);
          if (heading) return heading[1] === "#" ? <h3 key={key}>{inline(heading[2] ?? "", key)}</h3> : <h4 key={key}>{inline(heading[2] ?? "", key)}</h4>;
          const task = /^\s*[-*]\s+\[( |x|X)\]\s+(.+)$/.exec(line);
          if (task) return <p key={key} className={`dv-note-li${task[1] === " " ? "" : " is-done"}`}>{inline(task[2] ?? "", key)}</p>;
          const item = /^\s*[-*]\s+(.+)$/.exec(line);
          if (item) return <p key={key} className="dv-note-li">{inline(item[1] ?? "", key)}</p>;
          if (line.startsWith(">")) return <blockquote key={key}>{inline(line.replace(/^>\s?/, ""), key)}</blockquote>;
          return <p key={key}>{inline(line, key)}</p>;
        })}
      </div>
      <div className="dv-backlinks">
        <h5>Enlazan aquí · {backlinks.length}</h5>
        {backlinks.length ? (
          backlinks.map((candidate) => (
            <button key={candidate.name} type="button" className="dv-backlink" onClick={() => onOpen(candidate.name)}>
              <span className={`dv-dot is-${candidate.folder}`} />
              {candidate.name}
            </button>
          ))
        ) : (
          <p className="dv-none">Ninguna nota enlaza aquí todavía.</p>
        )}
      </div>
    </div>
  );
};
