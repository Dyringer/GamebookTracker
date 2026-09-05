function handleNodeSelected(params) {
    selectNode(params.nodes[0], selectedNodeId);
    updatePanel();
}

function keepCurrentNodeSelectedInsteadOfBareEdge(params) {
    if (params.nodes.length > 0) return;
    if (selectedNodeId && nodes.get(selectedNodeId)) {
        network.selectNodes([selectedNodeId]);
    } else {
        network.unselectAll();
    }
}

function snapToGrid(value) {
    const size = physicsConfig.manual.gridSize;
    return Math.round(value / size) * size;
}

function saveDraggedNodePositions(params) {
    if (layoutMode !== 'manual') return;
    const positions = network.getPositions(params.nodes);
    const updates = params.nodes.map(nodeId => {
        const snappedX = snapToGrid(positions[nodeId].x);
        const snappedY = snapToGrid(positions[nodeId].y);
        network.moveNode(nodeId, snappedX, snappedY);
        return { id: nodeId, x: snappedX, y: snappedY };
    });
    nodes.update(updates);
    autosaveState();
}

network.on("selectNode", handleNodeSelected);
network.on("selectEdge", keepCurrentNodeSelectedInsteadOfBareEdge);
network.on("dragEnd", saveDraggedNodePositions);

function freezeAllNodePositions() {
    const positions = network.getPositions();
    const updates = Object.keys(positions).map(idKey => {
        const id = Number(idKey);
        const snappedX = snapToGrid(positions[idKey].x);
        const snappedY = snapToGrid(positions[idKey].y);
        network.moveNode(id, snappedX, snappedY);
        return { id, x: snappedX, y: snappedY };
    });
    nodes.update(updates);
}

function snapAllNodePositions() {
    const positionedNodes = nodes.get().filter(n => typeof n.x === 'number' && typeof n.y === 'number');
    const updates = positionedNodes.map(n => {
        const snappedX = snapToGrid(n.x);
        const snappedY = snapToGrid(n.y);
        network.moveNode(n.id, snappedX, snappedY);
        return { id: n.id, x: snappedX, y: snappedY };
    });
    nodes.update(updates);
}

function applyLayoutMode() {
    if (layoutMode === 'hierarchical') {
        network.setOptions({
            layout: {
                hierarchical: {
                    enabled: true,
                    direction: physicsConfig.hierarchical.direction,
                    sortMethod: physicsConfig.hierarchical.sortMethod,
                    levelSeparation: physicsConfig.hierarchical.levelSeparation,
                    nodeSpacing: physicsConfig.hierarchical.nodeSpacing
                }
            },
            physics: { enabled: false }
        });
        return;
    }

    const physicsOptions = layoutMode === 'manual'
        ? { enabled: false }
        : {
            enabled: true,
            solver: 'forceAtlas2Based',
            forceAtlas2Based: {
                gravitationalConstant: physicsConfig.auto.gravitationalConstant,
                centralGravity: physicsConfig.auto.centralGravity,
                springLength: physicsConfig.auto.springLength,
                springConstant: physicsConfig.auto.springConstant,
                avoidOverlap: 1
            }
        };

    network.setOptions({
        layout: { hierarchical: { enabled: false } },
        physics: physicsOptions
    });
}

function syncLayoutModeUI() {
    document.getElementById('layoutModeSelect').value = layoutMode;

    document.getElementById('layoutConfigAuto').style.display = layoutMode === 'auto' ? 'flex' : 'none';
    document.getElementById('layoutConfigHierarchical').style.display = layoutMode === 'hierarchical' ? 'flex' : 'none';
    document.getElementById('layoutConfigManual').style.display = layoutMode === 'manual' ? 'flex' : 'none';

    document.getElementById('optSpreadLevel').value = physicsConfig.auto.spreadLevel;
    document.getElementById('spreadOut').textContent = t(`spread.${physicsConfig.auto.spreadLevel}`);
    document.getElementById('optCentralGravity').value = physicsConfig.auto.centralGravity;
    document.getElementById('cgOut').textContent = physicsConfig.auto.centralGravity;

    document.getElementById('optDirection').value = physicsConfig.hierarchical.direction;
    document.getElementById('optSortMethod').value = physicsConfig.hierarchical.sortMethod;
    document.getElementById('optLevelSeparation').value = physicsConfig.hierarchical.levelSeparation;
    document.getElementById('lsOut').textContent = physicsConfig.hierarchical.levelSeparation + ' px';
    document.getElementById('optNodeSpacing').value = physicsConfig.hierarchical.nodeSpacing;
    document.getElementById('nsOut').textContent = physicsConfig.hierarchical.nodeSpacing + ' px';

    document.getElementById('optGridSize').value = physicsConfig.manual.gridSize;
    document.getElementById('grOut').textContent = physicsConfig.manual.gridSize + ' px';
    document.getElementById('optAvoidOverlap').checked = physicsConfig.manual.avoidOverlap;
}

function setLayoutMode(mode) {
    const previousMode = layoutMode;
    if (mode === 'manual' && previousMode !== 'manual') {
        freezeAllNodePositions();
    }

    layoutMode = mode;
    applyLayoutMode();
    syncLayoutModeUI();
    renderNodeLevelSection(nodes.get(selectedNodeId));
    autosaveState();
}

function updateSpreadLevel(value) {
    const level = parseInt(value);
    applySpreadPreset(level);
    document.getElementById('spreadOut').textContent = t(`spread.${level}`);
    applyLayoutMode();
    debouncedAutosave();
}

function updateCentralGravity(value) {
    physicsConfig.auto.centralGravity = parseFloat(value);
    document.getElementById('cgOut').textContent = value;
    applyLayoutMode();
    debouncedAutosave();
}

function updateHierarchicalDirection(value) {
    physicsConfig.hierarchical.direction = value;
    applyLayoutMode();
    autosaveState();
}

function updateHierarchicalSortMethod(value) {
    physicsConfig.hierarchical.sortMethod = value;
    applyLayoutMode();
    autosaveState();
}

function updateLevelSeparation(value) {
    physicsConfig.hierarchical.levelSeparation = parseInt(value);
    document.getElementById('lsOut').textContent = value + ' px';
    applyLayoutMode();
    debouncedAutosave();
}

function updateNodeSpacing(value) {
    physicsConfig.hierarchical.nodeSpacing = parseInt(value);
    document.getElementById('nsOut').textContent = value + ' px';
    applyLayoutMode();
    debouncedAutosave();
}

function updateGridSizeConfig(value) {
    const size = parseInt(value);
    physicsConfig.manual.gridSize = size;
    document.getElementById('grOut').textContent = size + ' px';
    if (layoutMode === 'manual') snapAllNodePositions();
    debouncedAutosave();
}

function updateAvoidOverlap(checked) {
    physicsConfig.manual.avoidOverlap = checked;
    autosaveState();
}

function findNonOverlappingPosition(baseX, baseY) {
    const minDistance = Math.max(physicsConfig.manual.gridSize * 1.5, 60);
    const existingPositions = nodes.get()
        .filter(n => typeof n.x === 'number' && typeof n.y === 'number')
        .map(n => ({ x: n.x, y: n.y }));

    let x = baseX;
    let y = baseY;

    for (let attempt = 0; attempt < 12; attempt++) {
        const collides = existingPositions.some(p => Math.hypot(p.x - x, p.y - y) < minDistance);
        if (!collides) return { x: snapToGrid(x), y: snapToGrid(y) };

        const angle = (attempt / 12) * Math.PI * 2;
        const radius = minDistance * (1 + Math.floor(attempt / 12));
        x = baseX + Math.cos(angle) * radius;
        y = baseY + Math.sin(angle) * radius;
    }

    return { x: snapToGrid(x), y: snapToGrid(y) };
}

function findShortestPathEdgeIds(fromNodeId, toNodeId) {
    if (fromNodeId === toNodeId) return [];

    const outgoingEdgesByNode = new Map();
    edges.get().forEach(edge => {
        if (!outgoingEdgesByNode.has(edge.from)) outgoingEdgesByNode.set(edge.from, []);
        outgoingEdgesByNode.get(edge.from).push(edge);
    });

    const visitedNodeIds = new Set([fromNodeId]);
    const queue = [{ nodeId: fromNodeId, edgeIdsSoFar: [] }];

    while (queue.length > 0) {
        const { nodeId, edgeIdsSoFar } = queue.shift();
        const outgoingEdges = outgoingEdgesByNode.get(nodeId) || [];

        for (const edge of outgoingEdges) {
            if (visitedNodeIds.has(edge.to)) continue;

            const edgeIdsIncludingThis = [...edgeIdsSoFar, edge.id];
            if (edge.to === toNodeId) return edgeIdsIncludingThis;

            visitedNodeIds.add(edge.to);
            queue.push({ nodeId: edge.to, edgeIdsSoFar: edgeIdsIncludingThis });
        }
    }

    return null;
}

function highlightPathToSelectedNode() {
    const pathEdgeIds = new Set(findShortestPathEdgeIds(START_NODE_ID, selectedNodeId) || []);

    const updates = edges.get().map(edge => ({
        id: edge.id,
        color: pathEdgeIds.has(edge.id) ? EDGE_COLOR_PATH : EDGE_COLOR_DEFAULT
    }));

    if (updates.length > 0) edges.update(updates);
}

function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const value = parseInt(clean, 16);
    return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

function blendHexColors(baseHex, tintHex, tintAmount) {
    const base = hexToRgb(baseHex);
    const tint = hexToRgb(tintHex);
    const r = Math.round(base.r * (1 - tintAmount) + tint.r * tintAmount);
    const g = Math.round(base.g * (1 - tintAmount) + tint.g * tintAmount);
    const b = Math.round(base.b * (1 - tintAmount) + tint.b * tintAmount);
    return `rgb(${r}, ${g}, ${b})`;
}

function computeEffectiveBranchColors() {
    const outgoingByNode = new Map();
    edges.get().forEach(edge => {
        if (!outgoingByNode.has(edge.from)) outgoingByNode.set(edge.from, []);
        outgoingByNode.get(edge.from).push(edge.to);
    });

    const nodesById = new Map(nodes.get().map(n => [n.id, n]));
    const effectiveColor = new Map();
    const startNode = nodesById.get(START_NODE_ID);
    effectiveColor.set(START_NODE_ID, (startNode && startNode.branchColor) || null);

    const visited = new Set([START_NODE_ID]);
    const queue = [START_NODE_ID];

    while (queue.length > 0) {
        const currentId = queue.shift();
        const inheritedColor = effectiveColor.get(currentId);
        const neighbors = outgoingByNode.get(currentId) || [];

        neighbors.forEach(nextId => {
            if (visited.has(nextId)) return;
            visited.add(nextId);
            const nextNode = nodesById.get(nextId);
            const ownColor = nextNode && nextNode.branchColor;
            effectiveColor.set(nextId, ownColor || inheritedColor || null);
            queue.push(nextId);
        });
    }

    return effectiveColor;
}

function updateExplorationStatus() {
    const allNodes = nodes.get();
    const updates = [];
    const branchColors = computeEffectiveBranchColors();

    allNodes.forEach(node => {
        let status = node.status;

        if (node.id === START_NODE_ID) {
            status = 'start';
        } else if (!['success', 'death', 'special'].includes(status)) {
            const outgoingEdges = edges.get({ filter: e => e.from === node.id });
            status = outgoingEdges.length > 0 ? 'explored' : 'unexplored';
        }

        const baseColor = COLORS[status];
        const targetFontColor = FONT_BY_STATUS[status];

        const tint = branchColors.get(node.id);
        const targetBackground = tint ? blendHexColors(baseColor.background, tint, 0.3) : baseColor.background;
        const targetColor = { background: targetBackground, border: baseColor.border };

        const colorMismatch = !node.color || node.color.background !== targetColor.background || node.color.border !== targetColor.border;
        const fontMismatch = !node.font || node.font.color !== targetFontColor;

        if (node.status !== status || colorMismatch || fontMismatch) {
            updates.push({ id: node.id, status: status, color: targetColor, font: { color: targetFontColor } });
        }
    });

    if (updates.length > 0) nodes.update(updates);
    updateCounters();
}

