import type { FindingKind, GraphNode } from '../../core/types';

export interface FindingRow {
  nodeId: number;
  comment: string;
  kind: FindingKind;
  itemName: string;
  itemValue: number;
}

export type FindingsSortMode = 'paragraph' | 'kind';

const KIND_ORDER: FindingKind[] = ['+EQ', '-EQ', '+STATY', '-STATY'];

export function collectFindingRows(allNodes: GraphNode[]): FindingRow[] {
  const rows: FindingRow[] = [];
  for (const node of allNodes) {
    if (node.nodeType !== 'special') continue;
    for (const finding of node.findingDefs ?? []) {
      rows.push({ nodeId: node.id, comment: node.comment ?? '', kind: finding.kind, itemName: finding.item.name, itemValue: finding.item.value });
    }
  }
  return rows;
}

export function countByKind(rows: FindingRow[]): Record<FindingKind, number> {
  const counts: Record<FindingKind, number> = { '+EQ': 0, '-EQ': 0, '+STATY': 0, '-STATY': 0 };
  for (const row of rows) counts[row.kind]++;
  return counts;
}

export function filterFindingRows(rows: FindingRow[], query: string): FindingRow[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return rows;

  const asNumber = Number(trimmed);
  const isNumericQuery = trimmed !== '' && !Number.isNaN(asNumber);

  return rows.filter((row) => {
    if (isNumericQuery && String(row.nodeId).includes(trimmed)) return true;
    if (row.itemName.toLowerCase().includes(trimmed)) return true;
    if (row.comment.toLowerCase().includes(trimmed)) return true;
    return false;
  });
}

export function sortFindingRows(rows: FindingRow[], mode: FindingsSortMode): FindingRow[] {
  const sorted = [...rows];
  if (mode === 'kind') {
    sorted.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.nodeId - b.nodeId);
  } else {
    sorted.sort((a, b) => a.nodeId - b.nodeId);
  }
  return sorted;
}
