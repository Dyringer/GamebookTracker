export type NodeType = 'normal' | 'start' | 'success' | 'death' | 'special';

export type NodeDisplayStatus = 'unexplored' | 'explored' | 'start' | 'success' | 'death' | 'special';

export const COLORS: Record<NodeDisplayStatus, { background: string; border: string }> = {
  unexplored: { background: '#181818', border: '#2c2c2c' },
  explored: { background: '#424242', border: '#757575' },
  start: { background: '#0288d1', border: '#01579b' },
  success: { background: '#2e7d32', border: '#1b5e20' },
  death: { background: '#c62828', border: '#b71c1c' },
  special: { background: '#fbc02d', border: '#f57f17' },
};

export const FONT_BY_STATUS: Record<NodeDisplayStatus, string> = {
  unexplored: '#666',
  explored: '#fff',
  start: '#fff',
  success: '#fff',
  death: '#fff',
  special: '#000',
};

export type PlayerItemType = 'stat' | 'item';

export interface StatModifier {
  statId: number;
  value: number;
}

export interface PlayerItem {
  id: number;
  name: string;
  value: number;
  type: PlayerItemType;
  modifiers?: StatModifier[];
}

export type FindingKind = '+EQ' | '-EQ' | '+STATY' | '-STATY';

export function findingKindIcon(kind: FindingKind): string {
  return kind === '+EQ' || kind === '-EQ' ? '⚔️' : '➕';
}

export interface FindingEntry {
  id: number;
  kind: FindingKind;
  item: PlayerItem;
}

export interface GraphNode {
  id: number;
  label: string;
  nodeType: NodeType;
  color?: { background: string; border: string };
  font?: { color: string };
  comment?: string;
  findingDefs?: FindingEntry[];
  level?: number;
  x?: number;
  y?: number;
}

export interface GraphEdge {
  id?: string | number;
  from: number;
  to: number;
  color?: string;
  width?: number;
}

export interface LayerNodeState {
  visited: boolean;
  inventory?: PlayerItem[];
  note?: string;
}

export interface Playthrough {
  id: string;
  name: string;
  createdAt: string;
  nodeStates: Record<number, LayerNodeState>;
}

export interface UiSettings {
  showNote: boolean;
  showStats: boolean;
  showInventory: boolean;
  showCopyFrom: boolean;
  showFindings: boolean;
  showDice: boolean;
  combatEnabled: boolean;
}

export type LayoutMode = 'auto' | 'hierarchical' | 'manual';

export interface AutoPhysicsConfig {
  spreadLevel: number;
  gravitationalConstant: number;
  springLength: number;
  springConstant: number;
  centralGravity: number;
}

export interface HierarchicalPhysicsConfig {
  direction: 'LR' | 'UD';
  sortMethod: 'directed' | 'hubsize';
  levelSeparation: number;
  nodeSpacing: number;
}

export interface ManualPhysicsConfig {
  gridSize: number;
  avoidOverlap: boolean;
}

export interface PhysicsConfig {
  auto: AutoPhysicsConfig;
  hierarchical: HierarchicalPhysicsConfig;
  manual: ManualPhysicsConfig;
}

export interface CombatStatBindings {
  hpStatId?: number;
  armorStatId?: number;
  rollModifierStatId?: number;
}

export interface SaveGame {
  gameTitle: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  playthroughs: Playthrough[];
  activePlaythroughId: string;
  uiSettings: UiSettings;
  layoutMode: LayoutMode;
  physicsConfig: PhysicsConfig;
  combatStatBindings: CombatStatBindings;
  totalParagraphs?: number;
}

export interface LegacySaveGameV1 {
  gameTitle: string;
  nodes: Array<GraphNode & { status?: string; inventory?: PlayerItem[]; findings?: FindingEntry[]; note?: string }>;
  edges: GraphEdge[];
  uiSettings: UiSettings;
  layoutMode: LayoutMode;
  physicsConfig: PhysicsConfig;
  combatStatBindings: CombatStatBindings;
}

export interface GameRegistryStats {
  total: number;
  explored: number;
}

export interface GameRegistryEntry {
  id: string;
  title: string;
  lastPlayed: number;
  stats: GameRegistryStats;
}
