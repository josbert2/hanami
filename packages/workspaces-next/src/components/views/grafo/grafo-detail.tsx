import type Graph from "graphology";
import { useMemo, useState } from "react";
import { notify } from "@/components/notify/notify";
import { foldersOf, type GrafoDatos, type GrafoGroup, hubsOf, RELATION_LABELS } from "./grafo-data";

const HUBS_SHOWN = 8;
const FOLDERS_SHOWN = 6;
const NEIGHBORS_SHOWN = 40;

interface GrafoDetailProps {
  graph: Graph;
  datos: GrafoDatos;
  groups: GrafoGroup[];
  selected: string | null;
  reportHtml: string;
  onPick: (node: string) => void;
  onFocusGroup: (group: number) => void;
}

// Right column, two tabs: «Detalle» (the picked node and what it connects to, or the project's overview when nothing
// is picked) and «Reporte» (Graphify's GRAPH_REPORT.md).
export const GrafoDetail = ({ graph, datos, groups, selected, reportHtml, onPick, onFocusGroup }: GrafoDetailProps) => {
  const [tab, setTab] = useState<"detalle" | "reporte">("detalle");
  const nodeById = useMemo(() => new Map(datos.nodes.map((node) => [node.id, node])), [datos.nodes]);
  const groupById = useMemo(() => new Map(groups.map((group) => [group.id, group])), [groups]);
  const node = selected ? nodeById.get(selected) : undefined;

  return (
    <aside className="grafo-side grafo-detail">
      <div className="grafo-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "detalle"} onClick={() => setTab("detalle")}>
          {node ? "Detalle" : "Resumen"}
        </button>
        <button type="button" role="tab" aria-selected={tab === "reporte"} onClick={() => setTab("reporte")}>
          Reporte
        </button>
      </div>
      {tab === "reporte" ? (
        <div className="grafo-report" dangerouslySetInnerHTML={{ __html: reportHtml || "<p>Sin reporte todavía.</p>" }} />
      ) : node ? (
        <NodeDetail graph={graph} nodeId={node.id} nodeById={nodeById} groupById={groupById} onPick={onPick} onFocusGroup={onFocusGroup} />
      ) : (
        <Overview graph={graph} datos={datos} groups={groups} nodeById={nodeById} groupById={groupById} onPick={onPick} onFocusGroup={onFocusGroup} />
      )}
    </aside>
  );
};

type NodeMap = Map<string, GrafoDatos["nodes"][number]>;
type GroupMap = Map<number, GrafoGroup>;

const NodeDetail = ({ graph, nodeId, nodeById, groupById, onPick, onFocusGroup }: { graph: Graph; nodeId: string; nodeById: NodeMap; groupById: GroupMap; onPick: (node: string) => void; onFocusGroup: (group: number) => void }) => {
  const node = nodeById.get(nodeId);
  const byRelation = useMemo(() => {
    const sections = new Map<string, string[]>();
    graph.forEachEdge(nodeId, (_edge, attrs, source, target) => {
      const other = source === nodeId ? target : source;
      const title = RELATION_LABELS[attrs.relation as string] ?? "Conectado con";
      sections.set(title, [...(sections.get(title) ?? []), other]);
    });
    return [...sections.entries()].sort((first, second) => second[1].length - first[1].length);
  }, [graph, nodeId]);
  if (!node) return null;
  const group = groupById.get(node.group);
  const location = node.file ? `${node.file}${node.line ? `:${node.line.replace(/^L/, "")}` : ""}` : null;
  const degree = graph.hasNode(nodeId) ? graph.degree(nodeId) : 0;
  let shown = 0;
  return (
    <div className="grafo-detail-body">
      <h2>{node.label}</h2>
      <div className="grafo-chips">
        {group ? (
          <button type="button" className="grafo-chip" onClick={() => onFocusGroup(group.id)}>
            <i style={{ background: group.color }} />
            {group.name}
          </button>
        ) : null}
        <span className="grafo-chip">{degree} conexiones</span>
      </div>
      {location ? (
        <button
          type="button"
          className="grafo-path"
          data-tip="Copiar ruta"
          onClick={() => {
            void navigator.clipboard.writeText(location);
            notify({ kind: "info", title: "Ruta copiada", body: location });
          }}
        >
          {location}
        </button>
      ) : null}
      {byRelation.map(([title, others]) => {
        const room = Math.max(0, NEIGHBORS_SHOWN - shown);
        const visible = others.slice(0, room);
        shown += visible.length;
        if (!visible.length) return null;
        return (
          <section key={title} className="grafo-section">
            <h3>
              {title} <em>{others.length}</em>
            </h3>
            <ul>
              {visible.map((other) => {
                const otherNode = nodeById.get(other);
                return (
                  <li key={other}>
                    <button type="button" className="grafo-link" onClick={() => onPick(other)}>
                      <i style={{ background: groupById.get(otherNode?.group ?? -1)?.color }} />
                      <span>{otherNode?.label ?? other}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
};

const Overview = ({ graph, datos, groups, nodeById, groupById, onPick, onFocusGroup }: { graph: Graph; datos: GrafoDatos; groups: GrafoGroup[]; nodeById: NodeMap; groupById: GroupMap; onPick: (node: string) => void; onFocusGroup: (group: number) => void }) => {
  const hubs = useMemo(() => hubsOf(graph, HUBS_SHOWN), [graph]);
  const folders = useMemo(() => foldersOf(datos, FOLDERS_SHOWN), [datos]);
  const files = useMemo(() => new Set(datos.nodes.map((node) => node.file).filter(Boolean)).size, [datos.nodes]);
  return (
    <div className="grafo-detail-body">
      <div className="grafo-kpis">
        <div><b>{datos.nodes.length.toLocaleString("es")}</b><span>nodos</span></div>
        <div><b>{graph.size.toLocaleString("es")}</b><span>conexiones</span></div>
        <div><b>{groups.length}</b><span>grupos</span></div>
        <div><b>{files}</b><span>archivos</span></div>
      </div>
      <section className="grafo-section">
        <h3>Piezas clave</h3>
        <ul>
          {hubs.map((hub) => {
            const hubNode = nodeById.get(hub.id);
            return (
              <li key={hub.id}>
                <button type="button" className="grafo-link" onClick={() => onPick(hub.id)}>
                  <i style={{ background: groupById.get(hubNode?.group ?? -1)?.color }} />
                  <span>{hubNode?.label ?? hub.id}</span>
                  <em>{hub.degree}</em>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="grafo-section">
        <h3>Dónde está el peso</h3>
        <ul>
          {folders.map(([folder, count]) => (
            <li key={folder} className="grafo-folder">
              <span>{folder}</span>
              <em>{count}</em>
              <i style={{ width: `${(count / datos.nodes.length) * 100}%` }} aria-hidden="true" />
            </li>
          ))}
        </ul>
      </section>
      <section className="grafo-section">
        <h3>Grupos más grandes</h3>
        <ul>
          {groups.slice(0, 5).map((group) => (
            <li key={group.id}>
              <button type="button" className="grafo-link" onClick={() => onFocusGroup(group.id)}>
                <i style={{ background: group.color }} />
                <span>{group.name}</span>
                <em>{group.size}</em>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
