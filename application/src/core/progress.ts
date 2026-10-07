import type { GraphEdge, GraphNode } from './types';

export interface GameProgress {
  explored: number;
  unexplored: number;
  undiscovered: number;
  total: number;
  percent: number;
  hasDeclaredTotal: boolean;
}

export function progressPercent(explored: number, total: number): number {
  return total > 0 ? Math.floor((explored / total) * 100) : 0;
}

export function computeProgress(allNodes: GraphNode[], allEdges: GraphEdge[], declaredTotal: number | null): GameProgress {
  const nodesWithOutgoing = new Set(allEdges.map((edge) => edge.from));
  const explored = allNodes.filter((node) => node.nodeType !== 'normal' || nodesWithOutgoing.has(node.id)).length;
  const discovered = allNodes.length;
  const total = Math.max(declaredTotal ?? 0, discovered);
  return {
    explored,
    unexplored: discovered - explored,
    undiscovered: total - discovered,
    total,
    percent: progressPercent(explored, total),
    hasDeclaredTotal: declaredTotal !== null,
  };
}
