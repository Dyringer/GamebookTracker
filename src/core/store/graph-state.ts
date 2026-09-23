import { DataSet } from 'vis-network/standalone';
import { Signal } from './signal';
import type { GraphEdge, GraphNode } from '../types';

export const START_NODE_ID = 1;

export const nodes = new DataSet<GraphNode, 'id'>([]);
export const edges = new DataSet<GraphEdge, 'id'>([]);
export const selectedNodeId = new Signal<number | null>(null);

export const VISUAL_ONLY_UPDATE = 'visual-only-update';

export function subscribeToDataSetChanges(dataset: DataSet<GraphNode, 'id'> | DataSet<GraphEdge, 'id'>, onChange: () => void): () => void {
  const listener = (_event: string, _properties: unknown, senderId: string | number | null | undefined) => {
    if (senderId === VISUAL_ONLY_UPDATE) return;
    onChange();
  };
  dataset.on('*', listener);
  return () => dataset.off('*', listener);
}

export function replaceNodes(next: GraphNode[]): void {
  nodes.clear();
  nodes.add(next);
}

export function replaceEdges(next: GraphEdge[]): void {
  edges.clear();
  edges.add(next);
}

export function setSelectedNodeId(id: number | null): void {
  selectedNodeId.set(id);
}

export function getIncomingNodeIds(nodeId: number): number[] {
  return [...new Set(edges.get({ filter: (e) => e.to === nodeId }).map((e) => e.from))];
}

export function createStartNode(label: string): GraphNode {
  return {
    id: START_NODE_ID,
    label: `${START_NODE_ID}\n[${label}]`,
    nodeType: 'start',
  };
}
