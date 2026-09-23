import { nodes, selectedNodeId } from '../../core/store/graph-state';
import type { FindingEntry, FindingKind, PlayerItem } from '../../core/types';
import { t, tAllLanguages } from '../../core/i18n';
import { setPlayerItems, nextId, applyValueDelta } from './inventory';
import { playerItems } from './inventory-state';
import { setNodeType } from '../graph/graph-actions';

export function getFindings(nodeId: number): FindingEntry[] {
  return nodes.get(nodeId)?.findingDefs ?? [];
}

function persistFindings(nodeId: number, findingDefs: FindingEntry[]): void {
  const node = nodes.get(nodeId);
  if (!node) return;

  const commentStillAuto = node.nodeType !== 'special' || node.comment === summarizeFindingKinds(node.findingDefs ?? []);
  if (!commentStillAuto) {
    nodes.update({ id: nodeId, findingDefs });
    return;
  }

  setNodeType(nodeId, 'special', summarizeFindingKinds(findingDefs), { findingDefs });
}

function summarizeFindingKinds(findingDefs: FindingEntry[]): string {
  const kinds = [...new Set(findingDefs.map((f) => f.kind))];
  return kinds.join(' ');
}

export function addFinding(nodeId: number, kind: FindingKind, item: Omit<PlayerItem, 'id'>): void {
  const findingDefs = getFindings(nodeId);
  const id = nextId(findingDefs);
  persistFindings(nodeId, [...findingDefs, { id, kind, item: { ...item, id } }]);
}

export function updateFindingItem(nodeId: number, findingId: number, item: PlayerItem): void {
  const findingDefs = getFindings(nodeId).map((f) => (f.id === findingId ? { ...f, item } : f));
  persistFindings(nodeId, findingDefs);
}

export function removeFinding(nodeId: number, findingId: number): void {
  const findingDefs = getFindings(nodeId).filter((f) => f.id !== findingId);
  persistFindings(nodeId, findingDefs);
}

function findMatchingItem(items: PlayerItem[], name: string, type: PlayerItem['type']): PlayerItem | undefined {
  return items.find((i) => i.type === type && i.name === name);
}

export function isWildcardFinding(item: PlayerItem): boolean {
  return item.type === 'stat' && tAllLanguages('item.wildcardStatName').includes(item.name);
}

export function canApplyFinding(inventory: PlayerItem[], entry: FindingEntry): boolean {
  if (isWildcardFinding(entry.item)) return false;
  if (entry.kind === '+EQ' || entry.kind === '+STATY') return true;
  return !!findMatchingItem(inventory, entry.item.name, entry.item.type);
}

export function applyFinding(entry: FindingEntry): void {
  if (isWildcardFinding(entry.item)) return;
  const nodeId = selectedNodeId.get();
  if (nodeId == null || !nodes.get(nodeId)) return;
  const inventory = playerItems.get();
  const gaining = entry.kind === '+EQ' || entry.kind === '+STATY';
  const existing = findMatchingItem(inventory, entry.item.name, entry.item.type);

  let updated: PlayerItem[];
  if (existing) {
    const delta = gaining ? entry.item.value : -entry.item.value;
    updated = applyValueDelta(inventory, existing.id, delta);
  } else if (gaining) {
    updated = [...inventory, { ...entry.item, id: nextId(inventory) }];
  } else {
    return;
  }

  setPlayerItems(nodeId, updated);
}

export function createDefaultFindingItem(kind: FindingKind): Omit<PlayerItem, 'id'> {
  const type: PlayerItem['type'] = kind === '+STATY' || kind === '-STATY' ? 'stat' : 'item';
  const name = type === 'stat' ? t('item.wildcardStatName') : t('item.defaultNewItemName');
  return { name, value: 1, type };
}
