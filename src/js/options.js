function applyUiSettings() {
    document.getElementById('noteSection').style.display = uiSettings.showNote ? '' : 'none';
    document.getElementById('inventorySection').style.display = uiSettings.showInventory ? '' : 'none';
    document.getElementById('diceSection').style.display = uiSettings.showDice ? '' : 'none';
    document.getElementById('combatSection').style.display = uiSettings.showCombat ? '' : 'none';
}

function syncOptionsCheckboxes() {
    document.getElementById('optShowNote').checked = uiSettings.showNote;
    document.getElementById('optShowInventory').checked = uiSettings.showInventory;
    document.getElementById('optShowDice').checked = uiSettings.showDice;
    document.getElementById('optShowCombat').checked = uiSettings.showCombat;
    syncLayoutModeUI();
}

function openOptionsPanel() {
    syncOptionsCheckboxes();
    document.getElementById('optionsOverlay').style.display = 'flex';
}

function closeOptionsPanel() {
    document.getElementById('optionsOverlay').style.display = 'none';
}

function fitGraphView() {
    network.fit({ animation: { duration: 500, easingFunction: 'easeInOutQuad' } });
}

