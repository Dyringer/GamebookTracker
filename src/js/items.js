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
    playerItems.push({ id: nextItemId++, name: name, value: value });
    renderPlayerItems();
    autosaveState();
}

function removePlayerItem(id) {
    playerItems = playerItems.filter(i => i.id !== id);
    renderPlayerItems();
    autosaveState();
}

function updateItemName(id, name) {
    const item = playerItems.find(i => i.id === id);
    if (item) item.name = name;
    debouncedAutosave();
}

function adjustItemValue(id, delta) {
    const item = playerItems.find(i => i.id === id);
    if (item) {
        item.value = Math.max(0, item.value + delta);
        const valSpan = document.getElementById(`item-val-${id}`);
        if (valSpan) valSpan.innerText = item.value;
    }
    debouncedAutosave();
}
