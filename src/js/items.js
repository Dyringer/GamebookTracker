function nextItemIdFor(items) {
    return items.reduce((max, i) => Math.max(max, i.id || 0), 0) + 1;
}

function getIncomingParentIds(nodeId) {
    const parentIds = edges.get({ filter: e => e.to === nodeId }).map(e => e.from);
    return [...new Set(parentIds)].sort((a, b) => a - b);
}

// A node's inventory is only recorded once someone visits it, so the first visit has to borrow
// the snapshot the player was carrying when they left the (first) paragraph leading here.
// visited guards against infinite recursion on graphs with loops back to an unvisited paragraph.
function computeInventorySnapshot(nodeId, preferredParentId, visited) {
    visited = visited || new Set();
    if (visited.has(nodeId)) return createDefaultPlayerItems();
    visited.add(nodeId);

    const node = nodes.get(nodeId);
    if (node && node.inventory) return node.inventory.map(item => ({ ...item }));

    if (nodeId === START_NODE_ID) return createDefaultPlayerItems();

    const parents = getIncomingParentIds(nodeId);
    if (parents.length === 0) return createDefaultPlayerItems();

    const sourceParent = (preferredParentId != null && parents.includes(preferredParentId)) ? preferredParentId : parents[0];
    return computeInventorySnapshot(sourceParent, undefined, visited);
}

function persistInventory(nodeId, items) {
    if (nodeId == null) return;
    if (!nodes.get(nodeId)) return;
    nodes.update({ id: nodeId, inventory: items.map(item => ({ ...item })) });
}

// The only way playerItems should be reassigned. Keeps the in-memory list and the
// selected node's persisted inventory snapshot from ever drifting apart.
function setPlayerItems(items) {
    playerItems = items;
    persistInventory(selectedNodeId, playerItems);
}

// Briefly, node.inventory was keyed by parent id ({ root: [...], "3": [...] }) instead of being a
// plain array. Flatten any such leftover shape back to a single array so old saves keep working.
function normalizeLegacyNodeInventories() {
    nodes.get().forEach(node => {
        const inv = node.inventory;
        if (inv == null || Array.isArray(inv)) return;

        const flattened = inv.root || Object.values(inv)[0] || [];
        persistInventory(node.id, flattened);
    });
}

function migrateLegacyInventoryIfNeeded(content) {
    if (!Array.isArray(content.playerItems)) return;

    const startNode = nodes.get(START_NODE_ID);
    if (!startNode || startNode.inventory) return;

    persistInventory(START_NODE_ID, content.playerItems);
}

function selectNode(newNodeId, preferredParentId) {
    if (selectedNodeId != null && selectedNodeId !== newNodeId) {
        persistInventory(selectedNodeId, playerItems);
    }

    selectedNodeId = newNodeId;
    setPlayerItems(computeInventorySnapshot(newNodeId, preferredParentId));

    renderPlayerItems();
}

function renderPlayerItems() {
    const container = document.getElementById('playerItemsContainer');
    container.innerHTML = '';
    playerItems.forEach(item => {
        const div = document.createElement('div');
        div.className = 'item-row';
        div.innerHTML = `
            <input type="text" value="${escapeHtmlAttr(item.name)}" placeholder="${t('panel.itemNamePlaceholder')}" oninput="updateItemName(${item.id}, this.value)">
            <div class="item-controls">
                <button class="item-btn" onclick="adjustItemValue(${item.id}, -1)">-</button>
                <span id="item-val-${item.id}" class="item-val">${item.value}</span>
                <button class="item-btn" onclick="adjustItemValue(${item.id}, 1)">+</button>
                <button class="item-btn item-del" onclick="removePlayerItem(${item.id})">✕</button>
            </div>
        `;
        container.appendChild(div);
    });
}

function addPlayerItem(name = t('item.defaultNewItemName'), value = 1) {
    setPlayerItems([...playerItems, { id: nextItemIdFor(playerItems), name: name, value: value }]);
    renderPlayerItems();
    autosaveState();
}

function removePlayerItem(id) {
    setPlayerItems(playerItems.filter(i => i.id !== id));
    renderPlayerItems();
    autosaveState();
}

function updateItemName(id, name) {
    const item = playerItems.find(i => i.id === id);
    if (item) item.name = name;
    setPlayerItems(playerItems);
    debouncedAutosave();
}

function adjustItemValue(id, delta) {
    const item = playerItems.find(i => i.id === id);
    if (item) {
        item.value = Math.max(0, item.value + delta);
        const valSpan = document.getElementById(`item-val-${id}`);
        if (valSpan) valSpan.innerText = item.value;
    }
    setPlayerItems(playerItems);
    debouncedAutosave();
}
