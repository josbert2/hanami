import { queryOptions } from "@tanstack/react-query";
import Graph from "graphology";
import { apiRequest } from "@/api/client";

export interface GrafoState {
  installed: boolean;
  exists: boolean;
  builtAt: number | null;
  stats: { nodes: number; edges: number; communities: number } | null;
  report: string;
  building: { step: string; label: boolean; startedAt: number } | null;
}

export interface GrafoNode {
  id: string;
  label: string;
  group: number;
  groupName: string | null;
  file: string | null;
  line: string | null;
  type: string | null;
}

export interface GrafoDatos {
  nodes: GrafoNode[];
  links: { source: string; target: string; relation: string | null }[];
  builtAt: number;
}

export interface GrafoGroup {
  id: number;
  name: string;
  color: string;
  size: number;
}

export const grafoQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["grafo", workspaceId],
    queryFn: ({ signal }) => apiRequest<GrafoState>(`/workspaces/${workspaceId}/grafo`, { signal }),
    enabled: Boolean(workspaceId),
  });

// Keyed by when it was built too: a rebuild is new data, the old one stays cached while it loads.
export const grafoDatosQuery = (workspaceId: string, builtAt: number | null) =>
  queryOptions({
    queryKey: ["grafo", workspaceId, "datos", builtAt],
    queryFn: ({ signal }) => apiRequest<GrafoDatos>(`/workspaces/${workspaceId}/grafo/datos`, { signal }),
    enabled: Boolean(workspaceId && builtAt),
    staleTime: Infinity,
  });

// Colors that read on the dark canvas and stay apart from each other; groups past these reuse them a step dimmer.
const PALETTE = ["#7aa2f7", "#f5a524", "#f7768e", "#4fd6be", "#9ece6a", "#e0af68", "#bb9af7", "#ff9e64", "#73daca", "#2ac3de", "#c0caf5", "#ff007c", "#b4f9f8", "#d4f36b"];
// Groups this small are leftovers (a lone constant, one config key): drawn gray and listed apart.
export const SMALL_GROUP_SIZE = 3;
const SMALL_GROUP_COLOR = "#5b5b63";

const NODE_MIN_SIZE = 2.5;
const NODE_MAX_SIZE = 16;

export const groupsOf = (datos: GrafoDatos): GrafoGroup[] => {
  const counts = new Map<number, { size: number; name: string | null }>();
  for (const node of datos.nodes) {
    const entry = counts.get(node.group) ?? { size: 0, name: node.groupName };
    entry.size += 1;
    counts.set(node.group, entry);
  }
  const sorted = [...counts.entries()].sort((first, second) => second[1].size - first[1].size);
  let colorIndex = 0;
  return sorted.map(([id, entry]) => {
    const isSmall = entry.size < SMALL_GROUP_SIZE;
    const color = isSmall ? SMALL_GROUP_COLOR : (PALETTE[colorIndex % PALETTE.length] ?? SMALL_GROUP_COLOR);
    if (!isSmall) colorIndex += 1;
    return { id, name: entry.name && !/^Community \d+$/.test(entry.name) ? entry.name : `Grupo ${id + 1}`, color, size: entry.size };
  });
};

// The graphology graph sigma draws: each group starts around its own spot on a spiral (bigger ones in the middle),
// so ForceAtlas2 only has to settle it instead of untangling a ball.
export const buildGraph = (datos: GrafoDatos, groups: GrafoGroup[]) => {
  const graph = new Graph({ multi: false, type: "undirected" });
  const groupById = new Map(groups.map((group, index) => [group.id, { ...group, index }]));
  for (const node of datos.nodes) {
    const group = groupById.get(node.group);
    const index = group?.index ?? 0;
    const angle = index * 2.399963;
    const radius = 40 * Math.sqrt(index);
    const spread = 6 + Math.sqrt(group?.size ?? 1) * 2;
    graph.addNode(node.id, {
      label: node.label,
      x: Math.cos(angle) * radius + (Math.random() - 0.5) * spread,
      y: Math.sin(angle) * radius + (Math.random() - 0.5) * spread,
      color: group?.color ?? SMALL_GROUP_COLOR,
      group: node.group,
      size: NODE_MIN_SIZE,
    });
  }
  for (const link of datos.links) {
    if (!graph.hasEdge(link.source, link.target)) graph.addEdge(link.source, link.target, { relation: link.relation });
  }
  graph.forEachNode((node) => graph.setNodeAttribute(node, "size", Math.min(NODE_MAX_SIZE, NODE_MIN_SIZE + Math.sqrt(graph.degree(node)) * 1.6)));
  return graph;
};

// «Piezas clave»: the most connected nodes (Graphify's «god nodes»).
export const hubsOf = (graph: Graph, count: number) =>
  graph
    .nodes()
    .map((node) => ({ id: node, degree: graph.degree(node) }))
    .sort((first, second) => second.degree - first.degree)
    .slice(0, count);

// Top folders by how many nodes they hold: where the weight of the project is.
export const foldersOf = (datos: GrafoDatos, count: number) => {
  const counts = new Map<string, number>();
  for (const node of datos.nodes) {
    const folder = node.file ? (node.file.includes("/") ? node.file.split("/").slice(0, 2).join("/") : node.file) : "(sin archivo)";
    counts.set(folder, (counts.get(folder) ?? 0) + 1);
  }
  return [...counts.entries()].sort((first, second) => second[1] - first[1]).slice(0, count);
};

export const RELATION_LABELS: Record<string, string> = {
  calls: "Llama a",
  imports: "Importa",
  imports_from: "Importa",
  contains: "Contiene",
  method: "Método",
  inherits: "Hereda de",
  implements: "Implementa",
  references: "Usa",
  uses: "Usa",
  defines: "Define",
  mentions: "Menciona",
  references_constant: "Usa",
  mixes_in: "Mezcla",
  declares: "Declara",
  indirect_call: "Llama a",
  case_of: "Caso de",
  dynamic_import: "Importa",
};
