function createNewUnexploredNode(id) {
    const newNode = {
        id: id,
        label: String(id),
        status: 'unexplored',
        color: COLORS.unexplored,
        font: { color: FONT_BY_STATUS.unexplored }
    };

    if (layoutMode === 'manual') {
        const sourcePosition = network.getPositions([selectedNodeId])[selectedNodeId] || { x: 0, y: 0 };
        const rawX = sourcePosition.x + 120 + (Math.random() - 0.5) * 80;
        const rawY = sourcePosition.y + (Math.random() - 0.5) * 150;

        if (physicsConfig.manual.avoidOverlap) {
            const freePosition = findNonOverlappingPosition(rawX, rawY);
            newNode.x = freePosition.x;
            newNode.y = freePosition.y;
        } else {
            newNode.x = snapToGrid(rawX);
            newNode.y = snapToGrid(rawY);
        }
    }

    return newNode;
}

function saveParagraph() {
    if (!selectedNodeId) return;

    const oldEdges = edges.get({ filter: e => e.from === selectedNodeId });
    edges.remove(oldEdges.map(e => e.id));

    const inputs = document.querySelectorAll('.target-node');
    const addedTargets = new Set();

    inputs.forEach(input => {
        const targetId = parseInt(input.value);
        if (isNaN(targetId) || targetId <= 0) return;
        if (addedTargets.has(targetId)) return;
        addedTargets.add(targetId);

        if (!nodes.get(targetId)) {
            nodes.add(createNewUnexploredNode(targetId));
        }
        edges.add({ from: selectedNodeId, to: targetId });
    });

    updateExplorationStatus();
    network.selectNodes([selectedNodeId]);
    updatePanel();
    autosaveState();
}

function deleteSelectedNode() {
    if (selectedNodeId === START_NODE_ID) {
        showToast("Nie możesz usunąć węzła startowego.");
        return;
    }

    removeEdgesConnectedToNode(selectedNodeId);
    nodes.remove(selectedNodeId);
    selectedNodeId = START_NODE_ID;
    updateExplorationStatus();
    network.selectNodes([START_NODE_ID]);
    updatePanel();
    autosaveState();
}

function removeEdgesConnectedToNode(nodeId) {
    const connectedEdges = edges.get({ filter: e => e.from === nodeId || e.to === nodeId });
    edges.remove(connectedEdges.map(e => e.id));
}

function searchParagraph() {
    const input = document.getElementById('searchInput');
    const targetId = parseInt(input.value);
    if (isNaN(targetId)) return;

    if (nodes.get(targetId)) {
        selectedNodeId = targetId;
        network.selectNodes([selectedNodeId]);
        network.focus(selectedNodeId, { scale: 1.0, animation: { duration: 500, easingFunction: 'easeInOutQuad' } });
        updatePanel();
    } else {
        showToast(`Paragraf ${targetId} nie istnieje na mapie.`);
    }
}
