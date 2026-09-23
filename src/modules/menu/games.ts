import { t } from '../../core/i18n';
import { storageGet, storageSet, storageDelete } from '../../core/storage/storage';
import { buildFreshSaveObject, loadGameState, migrateSaveIfLegacy } from '../../core/save';
import { showScreen } from '../../core/screen';
import { showToast } from '../shared-ui/toast';
import type { GameRegistryEntry, GameRegistryStats, LegacySaveGameV1, SaveGame } from '../../core/types';

const GAMES_REGISTRY_KEY = 'gamebook-tracker-games';
const ACTIVE_GAME_KEY = 'gamebook-tracker-active-id';
const LEGACY_AUTOSAVE_KEY = 'gamebook-tracker-autosave';

let gameStateQueue: Promise<unknown> = Promise.resolve();

export function withGameStateLock<T>(task: () => Promise<T>): Promise<T> {
  const result = gameStateQueue.then(task, task);
  gameStateQueue = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

export function gameSaveKey(id: string): string {
  return `gamebook-tracker-game-${id}`;
}

function createGameId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export async function loadRegistry(): Promise<GameRegistryEntry[]> {
  const value = await storageGet(GAMES_REGISTRY_KEY);
  return value ? JSON.parse(value) : [];
}

async function saveRegistry(list: GameRegistryEntry[]): Promise<void> {
  await storageSet(GAMES_REGISTRY_KEY, JSON.stringify(list));
}

export async function getActiveGameId(): Promise<string | null> {
  return storageGet(ACTIVE_GAME_KEY);
}

export async function setActiveGameId(id: string): Promise<void> {
  await storageSet(ACTIVE_GAME_KEY, id);
}

function computeStatsFromSave(saveObj: SaveGame): GameRegistryStats {
  const allNodes = saveObj.nodes || [];
  const edgesByFrom = new Set(saveObj.edges.map((e) => e.from));
  const explored = allNodes.filter((n) => n.nodeType !== 'normal' || edgesByFrom.has(n.id)).length;
  return { total: allNodes.length, explored };
}

async function addGameToRegistry(id: string, title: string, saveObj: SaveGame, stats?: GameRegistryStats): Promise<void> {
  const registry = await loadRegistry();
  registry.push({ id, title, lastPlayed: Date.now(), stats: stats || computeStatsFromSave(saveObj) });
  await storageSet(gameSaveKey(id), JSON.stringify(saveObj));
  await saveRegistry(registry);
}

export async function touchActiveGameRegistryEntryLocked(activeId: string, saveObj: SaveGame): Promise<void> {
  const registry = await loadRegistry();
  const entry = registry.find((g) => g.id === activeId);
  if (!entry) return;
  entry.title = saveObj.gameTitle || entry.title;
  entry.lastPlayed = Date.now();
  entry.stats = computeStatsFromSave(saveObj);
  await saveRegistry(registry);
}

export async function migrateLegacyAutosaveIfNeeded(): Promise<void> {
  return withGameStateLock(async () => {
    const registry = await loadRegistry();
    if (registry.length > 0) return;

    const legacyValue = await storageGet(LEGACY_AUTOSAVE_KEY);
    if (!legacyValue) return;

    const parsed: SaveGame | LegacySaveGameV1 = JSON.parse(legacyValue);
    const saveObj = migrateSaveIfLegacy(parsed);
    const id = createGameId();

    await addGameToRegistry(id, saveObj.gameTitle || t('menu.defaultGameTitle'), saveObj);
    await setActiveGameId(id);
    await storageDelete(LEGACY_AUTOSAVE_KEY);
  });
}

export async function createNewGame(title: string): Promise<string> {
  return withGameStateLock(async () => {
    const id = createGameId();
    const saveObj = buildFreshSaveObject(title);

    await addGameToRegistry(id, saveObj.gameTitle, saveObj);
    return id;
  });
}

export async function deleteGame(id: string): Promise<void> {
  return withGameStateLock(async () => {
    const registry = await loadRegistry();
    const filtered = registry.filter((g) => g.id !== id);
    await saveRegistry(filtered);
    await storageDelete(gameSaveKey(id));

    const activeId = await getActiveGameId();
    if (activeId === id) {
      await storageDelete(ACTIVE_GAME_KEY);
    }
  });
}

export async function renameGame(id: string, newTitle: string): Promise<void> {
  const finalTitle = (newTitle || '').trim();
  if (!finalTitle) return;

  return withGameStateLock(async () => {
    const registry = await loadRegistry();
    const entry = registry.find((g) => g.id === id);
    if (!entry) return;
    entry.title = finalTitle;
    await saveRegistry(registry);

    const saveValue = await storageGet(gameSaveKey(id));
    if (!saveValue) return;
    const saveObj = migrateSaveIfLegacy(JSON.parse(saveValue));
    saveObj.gameTitle = finalTitle;
    await storageSet(gameSaveKey(id), JSON.stringify(saveObj));
  });
}

export async function duplicateGame(id: string): Promise<string | null> {
  return withGameStateLock(async () => {
    const registry = await loadRegistry();
    const source = registry.find((g) => g.id === id);
    if (!source) return null;

    const saveValue = await storageGet(gameSaveKey(id));
    if (!saveValue) return null;

    const newId = createGameId();
    const saveObj = migrateSaveIfLegacy(JSON.parse(saveValue));
    const newTitle = t('menu.duplicateSuffix', { title: source.title });
    saveObj.gameTitle = newTitle;

    await addGameToRegistry(newId, newTitle, saveObj);
    return newId;
  });
}

export async function importGameFromSaveObject(content: SaveGame | LegacySaveGameV1): Promise<string> {
  return withGameStateLock(async () => {
    const saveObj = migrateSaveIfLegacy(content);
    const id = createGameId();
    const title = saveObj.gameTitle || t('menu.defaultImportedGameTitle');
    await addGameToRegistry(id, title, saveObj);
    return id;
  });
}

export async function switchToGame(id: string): Promise<void> {
  const saveValue = await storageGet(gameSaveKey(id));
  if (!saveValue) {
    showToast(t('toast.gameLoadFailed'));
    return;
  }

  await withGameStateLock(async () => {
    await setActiveGameId(id);
    loadGameState(JSON.parse(saveValue));
  });
  showScreen('graph');
}
