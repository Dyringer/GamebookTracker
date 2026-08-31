function renderCheckpointInfo() {
    const el = document.getElementById('checkpointInfo');
    if (!el) return;

    if (!currentCheckpoint) {
        el.textContent = 'Brak zapisanego checkpointu.';
        return;
    }

    const savedTime = new Date(currentCheckpoint.savedAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
    el.textContent = `Checkpoint: Paragraf ${currentCheckpoint.nodeId} (zapisano ${savedTime})`;
}

function saveCheckpoint() {
    currentCheckpoint = {
        nodeId: selectedNodeId,
        playerItems: playerItems.map(item => ({ ...item })),
        savedAt: Date.now()
    };
    renderCheckpointInfo();
    autosaveState();
    showToast(`Checkpoint zapisany na paragrafie ${selectedNodeId}.`);
}

function loadCheckpoint() {
    if (!currentCheckpoint) {
        showToast('Brak zapisanego checkpointu.');
        return;
    }

    showConfirm(`Wrócić do checkpointu (Paragraf ${currentCheckpoint.nodeId})? Obecny stan ekwipunku zostanie zastąpiony.`, () => {
        playerItems = currentCheckpoint.playerItems.map(item => ({ ...item }));
        nextItemId = playerItems.reduce((max, i) => Math.max(max, i.id || 0), 0) + 1;
        renderPlayerItems();

        selectedNodeId = currentCheckpoint.nodeId;
        if (nodes.get(selectedNodeId)) {
            network.selectNodes([selectedNodeId]);
            network.focus(selectedNodeId, { scale: 1.0, animation: { duration: 500, easingFunction: 'easeInOutQuad' } });
        }

        updatePanel();
        autosaveState();
        showToast(`Wrócono do checkpointu (Paragraf ${currentCheckpoint.nodeId}).`);
    });
}
