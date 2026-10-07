import { COLORS, FONT_BY_STATUS } from '../../core/types';
import type { GraphNode, NodeDisplayStatus, NodeType } from '../../core/types';
import { nodes, edges, selectedNodeId, subscribeToDataSetChanges, setSelectedNodeId, START_NODE_ID, VISUAL_ONLY_UPDATE } from '../../core/store/graph-state';
import { layoutMode, physicsConfig } from '../../core/store/ui-state';
import { activePlaythroughId, getActiveNodeState, isVisitedInAnyPlaythrough, setNodeVisited } from '../../core/store/playthroughs-state';
import { syncInventoryToUnvisitedTargets } from '../inventory/inventory';
import { t } from '../../core/i18n';
import { snapToGrid, findNonOverlappingPosition, findShortestPathEdgeIds, darkenHexColor } from './layout-math';
import { EDGE_COLOR_DEFAULT, EDGE_COLOR_OUTGOING, EDGE_COLOR_PATH } from './network-options';
import { GraphViewElement } from './graph-view';

export { subscribeToDataSetChanges };

export function selectNode(newNodeId: number): void {
  setSelectedNodeId(newNodeId);
  GraphViewElement.instance?.network?.selectNodes([newNodeId]);
}

export function createNewUnexploredNode(id: number): GraphNode {
  const newNode: GraphNode = { id, label: String(id), nodeType: 'normal' };

  const mode = layoutMode.get();

  if (mode === 'hierarchical') return newNode;

  const network = GraphViewElement.instance?.network;
  const sourceId = selectedNodeId.get();
  const sourcePosition = (network && sourceId != null ? network.getPositions([sourceId])[sourceId] : undefined) ?? { x: 0, y: 0 };
  const rawX = sourcePosition.x + 120 + (Math.random() - 0.5) * 80;
  const rawY = sourcePosition.y + (Math.random() - 0.5) * 150;

  if (mode === 'auto') {
    newNode.x = rawX;
    newNode.y = rawY;
    return newNode;
  }

  const manualConfig = physicsConfig.get().manual;

  if (manualConfig.avoidOverlap) {
    const existingPositions = nodes
      .get()
      .filter((n): n is GraphNode & { x: number; y: number } => typeof n.x === 'number' && typeof n.y === 'number')
      .map((n) => ({ x: n.x, y: n.y }));
    const freePosition = findNonOverlappingPosition(rawX, rawY, manualConfig.gridSize, existingPositions);
    newNode.x = freePosition.x;
    newNode.y = freePosition.y;
  } else {
    newNode.x = snapToGrid(rawX, manualConfig.gridSize);
    newNode.y = snapToGrid(rawY, manualConfig.gridSize);
  }

  return newNode;
}

function isStructurallyExplored(nodeId: number): boolean {
  return edges.get({ filter: (e) => e.from === nodeId }).length > 0;
}

export function displayStatusForNode(node: Pick<GraphNode, 'id' | 'nodeType'>): NodeDisplayStatus {
  if (node.nodeType !== 'normal') return node.nodeType;
  return isStructurallyExplored(node.id) ? 'explored' : 'unexplored';
}

export function statusLabelForNode(nodeType: NodeType, comment?: string): string | null {
  switch (nodeType) {
    case 'success':
      return t('node.label.success');
    case 'death':
      return t('node.label.death');
    case 'special':
      return comment || t('status.special.defaultComment');
    case 'start':
      return t('node.label.start');
    default:
      return null;
  }
}

export function setNodeType(nodeId: number, nodeType: NodeType, comment = '', extraFields?: Partial<GraphNode>): void {
  const bracketText = statusLabelForNode(nodeType, comment);
  const label = bracketText ? `${nodeId}\n[${bracketText}]` : String(nodeId);
  nodes.update({ id: nodeId, nodeType, label, comment, ...extraFields });
  setNodeVisited(activePlaythroughId.get(), nodeId, true);
  syncInventoryToUnvisitedTargets(nodeId);
  updateExplorationStatus();
}

export function applyChoiceTargets(sourceNodeId: number, targetIds: number[]): void {
  const activeId = activePlaythroughId.get();
  setNodeVisited(activeId, sourceNodeId, true);

  const brandNewTargetIds = targetIds.filter((targetId) => !nodes.get(targetId));
  brandNewTargetIds.forEach((targetId) => nodes.add(createNewUnexploredNode(targetId)));
  targetIds.forEach((targetId) => edges.add({ from: sourceNodeId, to: targetId }));

  syncInventoryToUnvisitedTargets(sourceNodeId);
  brandNewTargetIds.forEach((targetId) => setNodeVisited(activeId, targetId, true));
}

export function removeEdgesConnectedToNode(nodeId: number): void {
  const connectedEdges = edges.get({ filter: (e) => e.from === nodeId || e.to === nodeId });
  edges.remove(connectedEdges.map((e) => e.id!));
}

export function updateExplorationStatus(): void {
  const allNodes = nodes.get();
  const updates: Array<Partial<GraphNode> & { id: number }> = [];

  allNodes.forEach((node) => {
    const displayStatus = displayStatusForNode(node);
    const baseColor = COLORS[displayStatus];
    const targetFontColor = FONT_BY_STATUS[displayStatus];

    let targetBackground = baseColor.background;
    let targetBorder = baseColor.border;

    const visitedActive = !!getActiveNodeState(node.id)?.visited;
    if (!visitedActive && isVisitedInAnyPlaythrough(node.id)) {
      targetBackground = darkenHexColor(targetBackground, 0.55);
      targetBorder = darkenHexColor(targetBorder, 0.55);
    }

    const targetColor = { background: targetBackground, border: targetBorder };
    const bracketText = statusLabelForNode(node.nodeType, node.comment);
    const targetLabel = bracketText ? `${node.id}\n[${bracketText}]` : String(node.id);

    const colorMismatch = !node.color || node.color.background !== targetColor.background || node.color.border !== targetColor.border;
    const fontMismatch = !node.font || node.font.color !== targetFontColor;
    const labelMismatch = node.label !== targetLabel;

    if (colorMismatch || fontMismatch || labelMismatch) {
      updates.push({ id: node.id, label: targetLabel, color: targetColor, font: { color: targetFontColor } });
    }
  });

  if (updates.length > 0) nodes.update(updates);
}

export function highlightPathToSelectedNode(): void {
  const selectedId = selectedNodeId.get();
  if (selectedId == null) return;

  const visitedEdges = edges.get({
    filter: (e) => !!getActiveNodeState(e.from)?.visited && !!getActiveNodeState(e.to)?.visited,
  });

  const pathEdgeIds = new Set(findShortestPathEdgeIds(START_NODE_ID, selectedId, visitedEdges) || []);

  const updates = edges.get().map((edge) => ({
    id: edge.id!,
    color: pathEdgeIds.has(edge.id!) ? EDGE_COLOR_PATH : edge.from === selectedId ? EDGE_COLOR_OUTGOING : EDGE_COLOR_DEFAULT,
  }));

  if (updates.length > 0) edges.update(updates, VISUAL_ONLY_UPDATE);
}
