import type { GraphEdge, GraphNode } from '../../core/types';
import { START_NODE_ID } from '../../core/store/graph-state';
import { displayStatusForNode } from './graph-actions';

export interface GraphStats {
  totalParagraphs: number;
  successCount: number;
  deathCount: number;
  specialCount: number;
  avgOutDegree: number;
  maxDepth: number;
  unreachableCount: number;
  deadEndCount: number;
}

export function computeGraphStats(allNodes: GraphNode[], allEdges: GraphEdge[]): GraphStats {
  const totalParagraphs = allNodes.length;
  const successCount = allNodes.filter((n) => n.nodeType === 'success').length;
  const deathCount = allNodes.filter((n) => n.nodeType === 'death').length;
  const specialCount = allNodes.filter((n) => n.nodeType === 'special').length;

  const outgoingByNode = new Map<number, number[]>();
  allEdges.forEach((edge) => {
    if (!outgoingByNode.has(edge.from)) outgoingByNode.set(edge.from, []);
    outgoingByNode.get(edge.from)!.push(edge.to);
  });

  const avgOutDegree = totalParagraphs > 0 ? allEdges.length / totalParagraphs : 0;

  const visited = new Set<number>([START_NODE_ID]);
  const queue: Array<{ id: number; depth: number }> = [{ id: START_NODE_ID, depth: 0 }];
  let maxDepth = 0;

  while (queue.length > 0) {
    const current = queue.shift()!;
    maxDepth = Math.max(maxDepth, current.depth);
    const neighbors = outgoingByNode.get(current.id) || [];
    neighbors.forEach((nextId) => {
      if (!visited.has(nextId)) {
        visited.add(nextId);
        queue.push({ id: nextId, depth: current.depth + 1 });
      }
    });
  }

  const unreachableCount = totalParagraphs - visited.size;

  const deadEndCount = allNodes.filter((n) => {
    if (n.id === START_NODE_ID) return false;
    const hasOutgoing = (outgoingByNode.get(n.id) ?? []).length > 0;
    const isEnding = n.nodeType === 'success' || n.nodeType === 'death';
    return !hasOutgoing && !isEnding;
  }).length;

  return { totalParagraphs, successCount, deathCount, specialCount, avgOutDegree, maxDepth, unreachableCount, deadEndCount };
}

export interface ExplorationCounters {
  explored: number;
  unexplored: number;
}

export function computeExplorationCounters(allNodes: GraphNode[]): ExplorationCounters {
  let unexplored = 0;
  let explored = 0;
  allNodes.forEach((node) => {
    if (displayStatusForNode(node) === 'unexplored') unexplored++;
    else explored++;
  });
  return { explored, unexplored };
}
