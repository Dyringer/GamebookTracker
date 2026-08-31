function renderCheckpointInfo() {
    const el = document.getElementById('checkpointInfo');
    if (!el) return;

    if (!currentCheckpoint) {
        el.textContent = t('panel.checkpointNone');
        return;
    }

    const savedTime = new Date(currentCheckpoint.savedAt).toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
    el.textContent = t('checkpoint.info', { id: currentCheckpoint.nodeId, time: savedTime });
}

function saveCheckpoint() {
    currentCheckpoint = {
        nodeId: selectedNodeId,
        playerItems: playerItems.map(item => ({ ...item })),
        savedAt: Date.now()
    };
    renderCheckpointInfo();
    autosaveState();
    showToast(t('toast.checkpointSaved', { id: selectedNodeId }));
}

function loadCheckpoint() {
    if (!currentCheckpoint) {
        showToast(t('toast.checkpointNone'));
        return;
    }

    showConfirm(t('confirm.loadCheckpoint', { id: currentCheckpoint.nodeId }), () => {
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
        showToast(t('toast.checkpointLoaded', { id: currentCheckpoint.nodeId }));
    });
}
