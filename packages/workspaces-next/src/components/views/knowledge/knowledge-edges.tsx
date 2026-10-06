import { Fragment } from "react";
import type { CanvasEdge, CanvasNode } from "./knowledge-types";
import { anchorOf, edgeMiddleX, edgePath } from "./utils/node-geometry";

export const KnowledgeEdges = ({ nodes, edges }: { nodes: CanvasNode[]; edges: CanvasEdge[] }) => {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  return (
    <svg className="kedges" id="kedges" width="1" height="1">
      {edges.map((edge) => {
        const from = nodeById.get(edge.from);
        const to = nodeById.get(edge.to);
        if (!from || !to) return null;
        const end = anchorOf(to, "left");
        return (
          <Fragment key={`${edge.from}>${edge.to}`}>
            <path className={`kedge${edge.isDashed ? " is-dashed" : ""}`} d={edgePath(from, to)}></path>
            {edge.label ? (
              <g className="kedge-label" transform={`translate(${edgeMiddleX(anchorOf(from, "right"), end)} ${end.y})`}>
                <rect x="-16" y="-11" width="32" height="22" rx="6"></rect>
                <text textAnchor="middle" dy="4.5">
                  {edge.label}
                </text>
              </g>
            ) : null}
          </Fragment>
        );
      })}
    </svg>
  );
};
