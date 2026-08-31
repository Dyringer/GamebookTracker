(async function init() {
    await initLanguage();
    applyStaticTranslations();
    syncLanguageSwitcherUI();

    await migrateLegacyAutosaveIfNeeded();

    const activeId = await getActiveGameId();
    if (activeId) {
        const loaded = await tryLoadAutosave();
        if (loaded) {
            relabelAllNodesForLanguage();
            showScreen('graph');
            return;
        }
    }

    showScreen('menu');
    renderGameMenu();
})();
