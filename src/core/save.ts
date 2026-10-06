import type { LegacySaveGameV1, SaveGame } from './types';
import { edges, nodes, createStartNode, replaceEdges, replaceNodes, setSelectedNodeId, START_NODE_ID } from './store/graph-state';
import { gameTitle, setGameTitle, totalParagraphs, setTotalParagraphs } from './store/game-meta-state';
import { createDefaultPhysicsConfig, createDefaultUiSettings, physicsConfig, layoutMode, uiSettings, resetUiState, mergePhysicsConfig } from './store/ui-state';
import { playthroughs, activePlaythroughId, replacePlaythroughs, createEmptyPlaythrough } from './store/playthroughs-state';
import { combatStatBindings, createDefaultCombatStatBindings } from '../modules/combat/combat-state';
import { updateExplorationStatus } from '../modules/graph/graph-actions';
import { t } from './i18n';

export function buildSaveObject(overrides?: Partial<SaveGame>): SaveGame {
  return {
    gameTitle: gameTitle.get(),
    nodes: nodes.get(),
    edges: edges.get(),
    playthroughs: playthroughs.get(),
    activePlaythroughId: activePlaythroughId.get(),
    uiSettings: uiSettings.get(),
    layoutMode: layoutMode.get(),
    physicsConfig: physicsConfig.get(),
    combatStatBindings: combatStatBindings.get(),
    totalParagraphs: totalParagraphs.get() ?? undefined,
    ...overrides,
  };
}

export function buildFreshSaveObject(title: string): SaveGame {
  const firstPlaythrough = createEmptyPlaythrough(t('playthroughs.defaultFirstName'));
  firstPlaythrough.nodeStates[START_NODE_ID] = { visited: true };

  return {
    gameTitle: (title || '').trim() || t('menu.defaultNewGameTitle'),
    nodes: [createStartNode(t('node.label.start'))],
    edges: [],
    playthroughs: [firstPlaythrough],
    activePlaythroughId: firstPlaythrough.id,
    uiSettings: createDefaultUiSettings(),
    layoutMode: 'auto',
    physicsConfig: createDefaultPhysicsConfig(),
    combatStatBindings: createDefaultCombatStatBindings(),
  };
}

function isLegacySave(content: SaveGame | LegacySaveGameV1): content is LegacySaveGameV1 {
  return !Array.isArray((content as SaveGame).playthroughs);
}

const LEGACY_STATUS_TO_NODE_TYPE: Record<string, SaveGame['nodes'][number]['nodeType']> = {
  start: 'start',
  success: 'success',
  death: 'death',
  special: 'special',
};

function migrateLegacySave(legacy: LegacySaveGameV1): SaveGame {
  const playthrough = createEmptyPlaythrough(t('playthroughs.defaultFirstName'));

  const migratedNodes = legacy.nodes.map((legacyNode) => {
    const { status, inventory, findings, note, ...rest } = legacyNode;

    if (status && status !== 'unexplored') {
      playthrough.nodeStates[legacyNode.id] = {
        visited: true,
        ...(inventory ? { inventory } : null),
        ...(note ? { note } : null),
      };
    }

    return { ...rest, nodeType: LEGACY_STATUS_TO_NODE_TYPE[status ?? ''] ?? 'normal', findingDefs: findings };
  });

  return {
    gameTitle: legacy.gameTitle,
    nodes: migratedNodes,
    edges: legacy.edges,
    playthroughs: [playthrough],
    activePlaythroughId: playthrough.id,
    uiSettings: legacy.uiSettings,
    layoutMode: legacy.layoutMode,
    physicsConfig: legacy.physicsConfig,
    combatStatBindings: legacy.combatStatBindings,
  };
}

export function migrateSaveIfLegacy(content: SaveGame | LegacySaveGameV1): SaveGame {
  return isLegacySave(content) ? migrateLegacySave(content) : content;
}

export function loadGameState(content: SaveGame | LegacySaveGameV1): void {
  const save = migrateSaveIfLegacy(content);

  setSelectedNodeId(null);
  setGameTitle(save.gameTitle || '');
  setTotalParagraphs(save.totalParagraphs ?? null);

  replaceNodes(save.nodes);
  replaceEdges(save.edges);
  replacePlaythroughs(save.playthroughs, save.activePlaythroughId);

  const mergedUiSettings = { ...createDefaultUiSettings(), ...save.uiSettings };
  resetUiState({
    uiSettings: mergedUiSettings,
    layoutMode: save.layoutMode || 'auto',
    physicsConfig: mergePhysicsConfig(save.physicsConfig),
  });
  combatStatBindings.set({ ...createDefaultCombatStatBindings(), ...save.combatStatBindings });

  setSelectedNodeId(START_NODE_ID);

  updateExplorationStatus();
}
