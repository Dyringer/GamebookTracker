export function snapToGrid(value: number, gridSize: number): number {
  return Math.round(value / gridSize) * gridSize;
}

const POINTS_PER_RING = 12;
const MAX_RINGS = 8;

export function findNonOverlappingPosition(
  baseX: number,
  baseY: number,
  gridSize: number,
  existingPositions: Array<{ x: number; y: number }>
): { x: number; y: number } {
  const minDistance = Math.max(gridSize * 1.5, 60);

  let x = baseX;
  let y = baseY;

  for (let attempt = 0; attempt < POINTS_PER_RING * MAX_RINGS; attempt++) {
    const collides = existingPositions.some(p => Math.hypot(p.x - x, p.y - y) < minDistance);
    if (!collides) return { x: snapToGrid(x, gridSize), y: snapToGrid(y, gridSize) };

    const ring = Math.floor(attempt / POINTS_PER_RING);
    const angle = ((attempt % POINTS_PER_RING) / POINTS_PER_RING) * Math.PI * 2;
    const radius = minDistance * (1 + ring);
    x = baseX + Math.cos(angle) * radius;
    y = baseY + Math.sin(angle) * radius;
  }

  return { x: snapToGrid(x, gridSize), y: snapToGrid(y, gridSize) };
}

export function findShortestPathEdgeIds(
  fromNodeId: number,
  toNodeId: number,
  edgeList: Array<{ id?: string | number; from: number; to: number }>
): Array<string | number> | null {
  if (fromNodeId === toNodeId) return [];

  const outgoingEdgesByNode = new Map<number, Array<{ id?: string | number; from: number; to: number }>>();
  edgeList.forEach(edge => {
    if (!outgoingEdgesByNode.has(edge.from)) outgoingEdgesByNode.set(edge.from, []);
    outgoingEdgesByNode.get(edge.from)!.push(edge);
  });

  const visitedNodeIds = new Set<number>([fromNodeId]);
  const queue: Array<{ nodeId: number; edgeIdsSoFar: Array<string | number> }> = [
    { nodeId: fromNodeId, edgeIdsSoFar: [] }
  ];

  while (queue.length > 0) {
    const { nodeId, edgeIdsSoFar } = queue.shift()!;
    const outgoingEdges = outgoingEdgesByNode.get(nodeId) || [];

    for (const edge of outgoingEdges) {
      if (visitedNodeIds.has(edge.to)) continue;

      const edgeIdsIncludingThis = [...edgeIdsSoFar, edge.id as string | number];
      if (edge.to === toNodeId) return edgeIdsIncludingThis;

      visitedNodeIds.add(edge.to);
      queue.push({ nodeId: edge.to, edgeIdsSoFar: edgeIdsIncludingThis });
    }
  }

  return null;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const value = parseInt(clean, 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

export function darkenHexColor(color: string, amount: number): string {
  const base = color.startsWith('#') ? hexToRgb(color) : parseRgbString(color);
  const r = Math.round(base.r * (1 - amount));
  const g = Math.round(base.g * (1 - amount));
  const b = Math.round(base.b * (1 - amount));
  return `rgb(${r}, ${g}, ${b})`;
}

function parseRgbString(rgb: string): { r: number; g: number; b: number } {
  const match = rgb.match(/(\d+),\s*(\d+),\s*(\d+)/);
  if (!match) return { r: 0, g: 0, b: 0 };
  return { r: Number(match[1]), g: Number(match[2]), b: Number(match[3]) };
}
