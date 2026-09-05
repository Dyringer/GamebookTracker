const GAMES_REGISTRY_KEY = 'gamebook-tracker-games';
const ACTIVE_GAME_KEY = 'gamebook-tracker-active-id';
const LEGACY_AUTOSAVE_KEY = 'gamebook-tracker-autosave';

// Registry reads/writes are read-modify-write over the network (unlike the old synchronous
// localStorage). Two concurrent callers (e.g. autosave vs. an explicit user action) could each
// read the same base list and then overwrite each other's changes. Serializing every top-level
// registry-touching call through this queue prevents that lost-update race.
let registryQueue = Promise.resolve();

function withRegistryLock(task) {
    const result = registryQueue.then(task, task);
    registryQueue = result.then(() => {}, () => {});
    return result;
}

function defaultGameTitle() {
    return t('menu.defaultGameTitle');
}

function gameSaveKey(id) {
    return `gamebook-tracker-game-${id}`;
}

function createGameId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

async function loadRegistry() {
    const value = await storageGet(GAMES_REGISTRY_KEY);
    return value ? JSON.parse(value) : [];
}

async function saveRegistry(list) {
    await storageSet(GAMES_REGISTRY_KEY, JSON.stringify(list));
}

async function getActiveGameId() {
    return storageGet(ACTIVE_GAME_KEY);
}

async function setActiveGameId(id) {
    await storageSet(ACTIVE_GAME_KEY, id);
}

function computeStatsFromSave(saveObj) {
    const allNodes = saveObj.nodes || [];
    const explored = allNodes.filter(n => n.status && n.status !== 'unexplored').length;
    return { total: allNodes.length, explored: explored };
}

async function addGameToRegistry(id, title, saveObj, stats) {
    const registry = await loadRegistry();
    registry.push({ id: id, title: title, lastPlayed: Date.now(), stats: stats || computeStatsFromSave(saveObj) });
    await storageSet(gameSaveKey(id), JSON.stringify(saveObj));
    await saveRegistry(registry);
}

async function migrateLegacyAutosaveIfNeeded() {
    return withRegistryLock(async () => {
        const registry = await loadRegistry();
        if (registry.length > 0) return;

        const legacyValue = await storageGet(LEGACY_AUTOSAVE_KEY);
        if (!legacyValue) return;

        const saveObj = JSON.parse(legacyValue);
        const id = createGameId();

        await addGameToRegistry(id, saveObj.gameTitle || defaultGameTitle(), saveObj);
        await setActiveGameId(id);
        await storageDelete(LEGACY_AUTOSAVE_KEY);
    });
}

async function createNewGame(title) {
    return withRegistryLock(async () => {
        const id = createGameId();
        const saveObj = buildFreshSaveObject(title);

        await addGameToRegistry(id, saveObj.gameTitle, saveObj);
        return id;
    });
}

async function deleteGame(id) {
    return withRegistryLock(async () => {
        const registry = await loadRegistry();
        const filtered = registry.filter(g => g.id !== id);
        await saveRegistry(filtered);
        await storageDelete(gameSaveKey(id));

        const activeId = await getActiveGameId();
        if (activeId === id) {
            await storageDelete(ACTIVE_GAME_KEY);
        }
    });
}

async function renameGame(id, newTitle) {
    const finalTitle = (newTitle || '').trim();
    if (!finalTitle) return;

    return withRegistryLock(async () => {
        const registry = await loadRegistry();
        const entry = registry.find(g => g.id === id);
        if (!entry) return;
        entry.title = finalTitle;
        await saveRegistry(registry);

        const saveValue = await storageGet(gameSaveKey(id));
        if (!saveValue) return;
        const saveObj = JSON.parse(saveValue);
        saveObj.gameTitle = finalTitle;
        await storageSet(gameSaveKey(id), JSON.stringify(saveObj));
    });
}

async function duplicateGame(id) {
    return withRegistryLock(async () => {
        const registry = await loadRegistry();
        const source = registry.find(g => g.id === id);
        if (!source) return null;

        const saveValue = await storageGet(gameSaveKey(id));
        if (!saveValue) return null;

        const newId = createGameId();
        const saveObj = JSON.parse(saveValue);
        const newTitle = t('menu.duplicateSuffix', { title: source.title });
        saveObj.gameTitle = newTitle;

        await addGameToRegistry(newId, newTitle, saveObj, source.stats);
        return newId;
    });
}

async function exportGame(id) {
    const saveValue = await storageGet(gameSaveKey(id));
    if (!saveValue) {
        showToast(t('toast.gameLoadFailed'));
        return;
    }

    const saveObj = JSON.parse(saveValue);
    const title = saveObj.gameTitle || t('menu.defaultExportFilenameSlug');
    downloadJson(`${sanitizeFilename(title)}_save.json`, saveObj);
}

async function importGameFromSaveObject(saveObj) {
    return withRegistryLock(async () => {
        const id = createGameId();
        const title = saveObj.gameTitle || t('menu.defaultImportedGameTitle');
        await addGameToRegistry(id, title, saveObj);
        return id;
    });
}

async function switchToGame(id) {
    const saveValue = await storageGet(gameSaveKey(id));
    if (!saveValue) {
        showToast(t('toast.gameLoadFailed'));
        return;
    }

    loadGameState(JSON.parse(saveValue));
    await setActiveGameId(id);
    showScreen('graph');
}

async function touchActiveGameRegistryEntry(activeId, saveObj) {
    return withRegistryLock(async () => {
        const registry = await loadRegistry();
        const entry = registry.find(g => g.id === activeId);
        if (!entry) return;
        entry.title = saveObj.gameTitle || entry.title;
        entry.lastPlayed = Date.now();
        entry.stats = computeStatsFromSave(saveObj);
        await saveRegistry(registry);
    });
}
