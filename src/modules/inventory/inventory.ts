import { nodes, edges } from '../../core/store/graph-state';
import { activePlaythroughId, getNodeState, setNodeInventory } from '../../core/store/playthroughs-state';
import type { PlayerItem } from '../../core/types';
import { playerItems, setPlayerItemsState } from './inventory-state';

function cloneItems(items: PlayerItem[]): PlayerItem[] {
  return items.map((item) => ({ ...item }));
}

export function nextId(items: ReadonlyArray<{ id: number }>): number {
  return items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
}

function getStoredNodeInventory(playthroughId: string, nodeId: number): PlayerItem[] | undefined {
  const state = getNodeState(playthroughId, nodeId);
  return state?.inventory ? cloneItems(state.inventory) : undefined;
}

export function syncInventoryToUnvisitedTargets(sourceNodeId: number): void {
  const playthroughId = activePlaythroughId.get();
  const sourceItems = getStoredNodeInventory(playthroughId, sourceNodeId);
  if (!sourceItems) return;

  const targetIds = [...new Set(edges.get({ filter: (e) => e.from === sourceNodeId }).map((e) => e.to))];

  targetIds.forEach((targetId) => {
    if (!nodes.get(targetId)) return;
    const targetState = getNodeState(playthroughId, targetId);
    if (targetState?.visited) return;
    setNodeInventory(playthroughId, targetId, cloneItems(sourceItems));
  });
}

export function persistInventory(nodeId: number | null, items: PlayerItem[]): void {
  if (nodeId == null) return;
  if (!nodes.get(nodeId)) return;
  setNodeInventory(activePlaythroughId.get(), nodeId, cloneItems(items));
  syncInventoryToUnvisitedTargets(nodeId);
}

export function setPlayerItems(nodeId: number | null, items: PlayerItem[]): void {
  setPlayerItemsState(items);
  persistInventory(nodeId, items);
}

export function copyInventoryFromNode(sourceNodeId: number, targetNodeId: number): void {
  const sourceItems = getStoredNodeInventory(activePlaythroughId.get(), sourceNodeId);
  if (!sourceItems) return;
  setPlayerItems(targetNodeId, sourceItems);
}

export function applyValueDelta(items: PlayerItem[], id: number, delta: number): PlayerItem[] {
  const current = items.find((i) => i.id === id);
  if (!current) return items;
  const newValue = Math.max(0, current.value + delta);
  if (current.type === 'item' && newValue === 0) return items.filter((i) => i.id !== id);
  return items.map((i) => (i.id === id ? { ...i, value: newValue } : i));
}

export function loadInventoryForNode(nodeId: number): void {
  setPlayerItemsState(getStoredNodeInventory(activePlaythroughId.get(), nodeId) ?? []);
}

export interface ResolvedStat {
  id: number;
  name: string;
  base: number;
  bonus: number;
  total: number;
}

export function selectResolvedStats(): ResolvedStat[] {
  const items = playerItems.get();
  return items
    .filter((item) => item.type === 'stat')
    .map((stat) => {
      const bonus = items.reduce((sum, item) => {
        const modifier = item.modifiers?.find((m) => m.statId === stat.id);
        return modifier ? sum + modifier.value : sum;
      }, 0);
      return { id: stat.id, name: stat.name, base: stat.value, bonus, total: stat.value + bonus };
    });
}
