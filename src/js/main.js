(async function init() {
    const loaded = await tryLoadAutosave();
    if (!loaded) {
        applyUiSettings();
        renderPlayerItems();
        updatePanel();
    }
})();
