function updateCounters() {
    const allNodes = nodes.get();
    let unexploredCount = 0;
    let exploredCount = 0;

    allNodes.forEach(node => {
        if (node.status === 'unexplored') {
            unexploredCount++;
        } else {
            exploredCount++;
        }
    });

    document.getElementById('cnt-explored').innerText = exploredCount;
    document.getElementById('cnt-unexplored').innerText = unexploredCount;
}

function updatePanel() {
    document.getElementById('selectedNodeLabel').innerText = selectedNodeId;
    const node = nodes.get(selectedNodeId);
    const status = (node && node.status) ? node.status : 'unexplored';

    document.getElementById('paragraphNote').value = (node && node.note) || '';
    renderStatusBadge(status, node);
    renderChoiceInputs();
    renderNodeLevelSection(node);
    renderBranchColorSection(node);
    updateExplorationStatus();
    highlightPathToSelectedNode();
}

function renderNodeLevelSection(node) {
    const section = document.getElementById('nodeLevelSection');
    section.style.display = (layoutMode === 'hierarchical') ? '' : 'none';

    const input = document.getElementById('nodeLevelInput');
    input.value = (node && typeof node.level === 'number') ? node.level : '';
}

function updateNodeLevel(value) {
    const trimmed = value.trim();
    const level = trimmed === '' ? undefined : parseInt(trimmed);

    if (trimmed !== '' && isNaN(level)) return;

    nodes.update({ id: selectedNodeId, level: level });

    if (layoutMode === 'hierarchical') applyLayoutMode();
    debouncedAutosave();
}

function clearNodeLevel() {
    document.getElementById('nodeLevelInput').value = '';
    updateNodeLevel('');
}

function setBranchColorClearVisible(visible) {
    document.getElementById('branchColorClearBtn').style.display = visible ? 'flex' : 'none';
}

function renderBranchColorSection(node) {
    const hasOwnColor = !!(node && node.branchColor);
    document.getElementById('branchColorInput').value = hasOwnColor ? node.branchColor : '#ff6b6b';
    setBranchColorClearVisible(hasOwnColor);
}

function updateBranchColor(value) {
    nodes.update({ id: selectedNodeId, branchColor: value });
    setBranchColorClearVisible(true);
    updateExplorationStatus();
    debouncedAutosave();
}

function clearBranchColor() {
    nodes.update({ id: selectedNodeId, branchColor: undefined });
    document.getElementById('branchColorInput').value = '#ff6b6b';
    setBranchColorClearVisible(false);
    updateExplorationStatus();
    debouncedAutosave();
}

function updateParagraphNote(value) {
    nodes.update({ id: selectedNodeId, note: value });
    debouncedAutosave();
}

function renderStatusBadge(status, node) {
    const badge = document.getElementById('nodeStatusBadge');
    const commentBox = document.getElementById('commentBox');
    const commentInput = document.getElementById('specialComment');

    commentBox.style.display = 'none';

    switch (status) {
        case 'success':
            badge.innerText = 'Wygrana 🎉';
            badge.style.background = '#2e7d32';
            badge.style.color = '#fff';
            break;
        case 'death':
            badge.innerText = 'Śmierć 💀';
            badge.style.background = '#c62828';
            badge.style.color = '#fff';
            break;
        case 'special':
            badge.innerText = 'Specjalny ⭐️';
            badge.style.background = '#fbc02d';
            badge.style.color = '#000';
            commentBox.style.display = 'block';
            commentInput.value = node.comment || '';
            break;
        case 'start':
            badge.innerText = 'Start';
            badge.style.background = '#0288d1';
            badge.style.color = '#fff';
            break;
        case 'explored':
            badge.innerText = 'Zbadany';
            badge.style.background = '#424242';
            badge.style.color = '#fff';
            break;
        default:
            badge.innerText = 'Niezbadany';
            badge.style.background = '#181818';
            badge.style.color = '#666';
    }
}

function renderChoiceInputs() {
    const currentEdges = edges.get({ filter: e => e.from === selectedNodeId });
    const container = document.getElementById('choicesContainer');
    container.innerHTML = '';

    if (currentEdges.length > 0) {
        currentEdges.forEach(e => addChoiceInput(e.to));
    } else {
        addChoiceInput();
    }
}

function addChoiceInput(value = '') {
    const container = document.getElementById('choicesContainer');
    const div = document.createElement('div');
    div.className = 'choice-row';
    div.innerHTML = `<input type="number" pattern="[0-9]*" inputmode="numeric" placeholder="Nr paragrafu" class="target-node" value="${value}">
                      <button onclick="this.parentElement.remove()">✕</button>`;
    container.appendChild(div);
}

function updateCommentPreview() {
    const comment = document.getElementById('specialComment').value;
    nodes.update({ id: selectedNodeId, comment: comment, label: `${selectedNodeId}\n[${comment}]` });
    debouncedAutosave();
}

function setStatus(status) {
    const node = nodes.get(selectedNodeId);
    if (!node) return;

    if (selectedNodeId === START_NODE_ID && status !== 'normal') {
        showToast('Paragraf startowy zawsze pozostaje "Start" — nie można zmienić jego statusu.');
        return;
    }

    let finalStatus = status;
    let comment = '';
    let labelText = String(selectedNodeId);

    if (status === 'success') {
        labelText = `${selectedNodeId}\n[Wygrana 🎉]`;
    } else if (status === 'death') {
        labelText = `${selectedNodeId}\n[Śmierć 💀]`;
    } else if (status === 'special') {
        comment = document.getElementById('specialComment').value || 'Specjalny';
        labelText = `${selectedNodeId}\n[${comment}]`;
    } else if (selectedNodeId === START_NODE_ID) {
        finalStatus = 'start';
        labelText = `${START_NODE_ID}\n[Start]`;
    } else {
        finalStatus = 'explored';
    }

    nodes.update({
        id: selectedNodeId,
        status: finalStatus,
        label: labelText,
        color: COLORS[finalStatus],
        comment: comment,
        font: { color: FONT_BY_STATUS[finalStatus] }
    });

    updatePanel();
    autosaveState();
}
