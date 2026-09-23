import { nodes, edges, START_NODE_ID } from '../../core/store/graph-state';
import { purgeNodeFromAllPlaythroughs } from '../../core/store/playthroughs-state';
import { applyChoiceTargets, removeEdgesConnectedToNode, selectNode, updateExplorationStatus } from '../graph/graph-actions';

export function saveParagraphChoices(sourceNodeId: number, targetIds: number[]): void {
  const oldEdges = edges.get({ filter: (e) => e.from === sourceNodeId });
  edges.remove(oldEdges.map((e) => e.id!));

  applyChoiceTargets(sourceNodeId, targetIds);
  updateExplorationStatus();
}

export function parseChoiceTargetIds(rawValues: string[]): number[] {
  const targetIds: number[] = [];
  const seen = new Set<number>();

  for (const raw of rawValues) {
    const targetId = parseInt(raw, 10);
    if (Number.isNaN(targetId) || targetId <= 0) continue;
    if (seen.has(targetId)) continue;
    seen.add(targetId);
    targetIds.push(targetId);
  }

  return targetIds;
}

export function deleteNode(nodeId: number): void {
  removeEdgesConnectedToNode(nodeId);
  nodes.remove(nodeId);
  purgeNodeFromAllPlaythroughs(nodeId);
  selectNode(START_NODE_ID);
  updateExplorationStatus();
}
