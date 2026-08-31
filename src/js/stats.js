function computeGraphStats() {
    const allNodes = nodes.get();
    const allEdges = edges.get();

    const totalParagraphs = allNodes.length;
    const successCount = allNodes.filter(n => n.status === 'success').length;
    const deathCount = allNodes.filter(n => n.status === 'death').length;
    const specialCount = allNodes.filter(n => n.status === 'special').length;

    const outgoingByNode = new Map();
    allEdges.forEach(edge => {
        if (!outgoingByNode.has(edge.from)) outgoingByNode.set(edge.from, []);
        outgoingByNode.get(edge.from).push(edge.to);
    });

    const avgOutDegree = totalParagraphs > 0 ? (allEdges.length / totalParagraphs) : 0;

    const visited = new Set([START_NODE_ID]);
    const queue = [{ id: START_NODE_ID, depth: 0 }];
    let maxDepth = 0;

    while (queue.length > 0) {
        const current = queue.shift();
        maxDepth = Math.max(maxDepth, current.depth);
        const neighbors = outgoingByNode.get(current.id) || [];
        neighbors.forEach(nextId => {
            if (!visited.has(nextId)) {
                visited.add(nextId);
                queue.push({ id: nextId, depth: current.depth + 1 });
            }
        });
    }

    const unreachableCount = totalParagraphs - visited.size;

    const deadEndCount = allNodes.filter(n => {
        if (n.id === START_NODE_ID) return false;
        const hasOutgoing = outgoingByNode.has(n.id) && outgoingByNode.get(n.id).length > 0;
        const isEnding = n.status === 'success' || n.status === 'death';
        return !hasOutgoing && !isEnding;
    }).length;

    return { totalParagraphs, successCount, deathCount, specialCount, avgOutDegree, maxDepth, unreachableCount, deadEndCount };
}

function statsRow(label, value, warningIfPositive) {
    const isPositive = typeof value === 'number' && value > 0;
    const cssClass = warningIfPositive
        ? (isPositive ? 'warning-bad' : 'warning-ok')
        : '';
    return `<div class="stats-row ${cssClass}"><span>${label}</span><strong>${value}</strong></div>`;
}

function renderStatsPanel() {
    const stats = computeGraphStats();
    const rows = [
        statsRow('Liczba paragrafów', stats.totalParagraphs, false),
        statsRow('Wygrane zakończenia', stats.successCount, false),
        statsRow('Zgony', stats.deathCount, false),
        statsRow('Specjalne', stats.specialCount, false),
        statsRow('Najdalszy paragraf od startu (min. kroków)', stats.maxDepth, false),
        statsRow('Średnia liczba wyjść na paragraf', stats.avgOutDegree.toFixed(1), false),
        statsRow('Nieosiągalne paragrafy', stats.unreachableCount, true),
        statsRow('Martwe końce (bez wyjść, nie oznaczone)', stats.deadEndCount, true)
    ];
    document.getElementById('statsContent').innerHTML = rows.join('');
}

function openStatsPanel() {
    renderStatsPanel();
    document.getElementById('statsOverlay').style.display = 'flex';
}

function closeStatsPanel() {
    document.getElementById('statsOverlay').style.display = 'none';
}

function updateUiSetting(key, value) {
    uiSettings[key] = value;
    applyUiSettings();
    autosaveState();
}
