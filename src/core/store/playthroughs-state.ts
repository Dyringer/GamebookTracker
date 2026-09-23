import { Signal } from './signal';
import type { LayerNodeState, Playthrough, PlayerItem } from '../types';

export const playthroughs = new Signal<Playthrough[]>([]);
export const activePlaythroughId = new Signal<string>('');

function createPlaythroughId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function createEmptyPlaythrough(name: string): Playthrough {
  return { id: createPlaythroughId(), name, createdAt: new Date().toISOString(), nodeStates: {} };
}

export function getPlaythrough(id: string): Playthrough | undefined {
  return playthroughs.get().find((p) => p.id === id);
}

export function getActivePlaythrough(): Playthrough | undefined {
  return getPlaythrough(activePlaythroughId.get());
}

export function getNodeState(playthroughId: string, nodeId: number): LayerNodeState | undefined {
  return getPlaythrough(playthroughId)?.nodeStates[nodeId];
}

export function getActiveNodeState(nodeId: number): LayerNodeState | undefined {
  return getNodeState(activePlaythroughId.get(), nodeId);
}

export function isVisitedInAnyPlaythrough(nodeId: number): boolean {
  return playthroughs.get().some((p) => p.nodeStates[nodeId]?.visited);
}

export function playthroughsWhereVisited(nodeId: number): Playthrough[] {
  return playthroughs.get().filter((p) => p.nodeStates[nodeId]?.visited);
}

function updatePlaythrough(id: string, updater: (p: Playthrough) => Playthrough): void {
  playthroughs.update((list) => list.map((p) => (p.id === id ? updater(p) : p)));
}

function updateNodeState(playthroughId: string, nodeId: number, patch: Partial<LayerNodeState>): void {
  updatePlaythrough(playthroughId, (p) => {
    const existing: LayerNodeState = p.nodeStates[nodeId] ?? { visited: false };
    return {
      ...p,
      nodeStates: { ...p.nodeStates, [nodeId]: { ...existing, ...patch } },
    };
  });
}

export function setNodeVisited(playthroughId: string, nodeId: number, visited: boolean): void {
  updateNodeState(playthroughId, nodeId, { visited });
}

export function setNodeInventory(playthroughId: string, nodeId: number, inventory: PlayerItem[]): void {
  updateNodeState(playthroughId, nodeId, { inventory });
}

export function setNodeNote(playthroughId: string, nodeId: number, note: string): void {
  updateNodeState(playthroughId, nodeId, { note });
}

export function addPlaythrough(playthrough: Playthrough): void {
  playthroughs.update((list) => [...list, playthrough]);
}

export function deletePlaythrough(id: string, startNodeId: number, fallbackName: string): void {
  const remaining = playthroughs.get().filter((p) => p.id !== id);

  if (remaining.length === 0) {
    const fresh = createEmptyPlaythrough(fallbackName);
    fresh.nodeStates[startNodeId] = { visited: true };
    playthroughs.set([fresh]);
    activePlaythroughId.set(fresh.id);
    return;
  }

  playthroughs.set(remaining);
  if (activePlaythroughId.get() === id) {
    activePlaythroughId.set(remaining[0]!.id);
  }
}

export function switchActivePlaythrough(id: string): void {
  if (getPlaythrough(id)) activePlaythroughId.set(id);
}

export function purgeNodeFromAllPlaythroughs(nodeId: number): void {
  playthroughs.update((list) =>
    list.map((p) => {
      if (!(nodeId in p.nodeStates)) return p;
      const nodeStates = { ...p.nodeStates };
      delete nodeStates[nodeId];
      return { ...p, nodeStates };
    }),
  );
}

export function replacePlaythroughs(next: Playthrough[], activeId: string): void {
  playthroughs.set(next);
  activePlaythroughId.set(activeId);
}
