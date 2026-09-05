function loadGameState(content) {
    if (content.gameTitle) {
        document.getElementById('gameTitle').value = content.gameTitle;
    }

    selectedNodeId = null;
    setPlayerItems([]);

    nodes.clear();
    edges.clear();
    nodes.add(content.nodes);
    edges.add(content.edges);

    normalizeLegacyNodeInventories();
    migrateLegacyInventoryIfNeeded(content);

    uiSettings = { ...createDefaultUiSettings(), ...content.uiSettings };
    applyUiSettings();

    physicsConfig = createDefaultPhysicsConfig();
    if (content.physicsConfig) {
        const savedAuto = content.physicsConfig.auto || {};
        if (typeof savedAuto.spreadLevel === 'number') {
            applySpreadPreset(savedAuto.spreadLevel);
        }
        if (typeof savedAuto.centralGravity === 'number') {
            physicsConfig.auto.centralGravity = savedAuto.centralGravity;
        }
        physicsConfig.hierarchical = { ...physicsConfig.hierarchical, ...content.physicsConfig.hierarchical };
        physicsConfig.manual = { ...physicsConfig.manual, ...content.physicsConfig.manual };
    }

    layoutMode = content.layoutMode || 'auto';
    applyLayoutMode();
    syncLayoutModeUI();

    updateExplorationStatus();
    selectNode(START_NODE_ID);
    updatePanel();
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const fileReader = new FileReader();

    fileReader.onload = async function (e) {
        try {
            const content = JSON.parse(e.target.result);
            if (!content || !Array.isArray(content.nodes) || !Array.isArray(content.edges)) {
                throw new Error('Brak wymaganych pól "nodes"/"edges" w pliku.');
            }
            const newId = await importGameFromSaveObject(content);
            await switchToGame(newId);
            showToast(t('toast.importedAsNewGame'));
        } catch (err) {
            console.error('Błąd wczytywania pliku:', err);
            showToast(t('toast.importInvalidFile'));
        }
    };

    fileReader.onerror = function () {
        showToast(t('toast.importReadError'));
    };

    fileReader.readAsText(file);
    event.target.value = '';
}
