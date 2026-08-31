const AUTOSAVE_KEY = 'gamebook-tracker-autosave';

const hasClaudeStorage = typeof window.storage !== 'undefined';

async function storageGet(key) {
    if (hasClaudeStorage) {
        return window.storage.get(key, false);
    }
    const value = localStorage.getItem(key);
    if (value === null) throw new Error('Klucz nie istnieje w localStorage.');
    return { key, value, shared: false };
}

async function storageSet(key, value) {
    if (hasClaudeStorage) {
        return window.storage.set(key, value, false);
    }
    localStorage.setItem(key, value);
    return { key, value, shared: false };
}

async function storageDelete(key) {
    if (hasClaudeStorage) {
        return window.storage.delete(key, false);
    }
    localStorage.removeItem(key);
    return { key, deleted: true, shared: false };
}

function showAutosaveIndicator() {
    const el = document.getElementById('autosaveIndicator');
    if (!el) return;
    el.style.opacity = '1';
    clearTimeout(showAutosaveIndicator._timer);
    showAutosaveIndicator._timer = setTimeout(() => { el.style.opacity = '0'; }, 1200);
}

function showToast(message, duration = 2500) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.style.display = 'block';
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => { toast.style.display = 'none'; }, duration);
}

function showConfirm(message, onConfirm) {
    const overlay = document.getElementById('modalOverlay');
    const msgEl = document.getElementById('modalMessage');
    const confirmBtn = document.getElementById('modalConfirmBtn');
    const cancelBtn = document.getElementById('modalCancelBtn');
    if (!overlay || !msgEl || !confirmBtn || !cancelBtn) {
        onConfirm();
        return;
    }

    msgEl.textContent = message;
    overlay.style.display = 'flex';

    function cleanup() {
        overlay.style.display = 'none';
        confirmBtn.removeEventListener('click', handleConfirm);
        cancelBtn.removeEventListener('click', handleCancel);
    }
    function handleConfirm() { cleanup(); onConfirm(); }
    function handleCancel() { cleanup(); }

    confirmBtn.addEventListener('click', handleConfirm);
    cancelBtn.addEventListener('click', handleCancel);
}

function debounce(fn, delay) {
    let timer;
    return function (...args) {
        clearTimeout(timer);
        timer = setTimeout(() => fn.apply(this, args), delay);
    };
}

async function autosaveState() {
    try {
        const title = document.getElementById('gameTitle').value.trim() || 'Moja Gra Paragrafowa';
        const stateObj = {
            gameTitle: title,
            playerItems: playerItems,
            nodes: nodes.get(),
            edges: edges.get(),
            checkpoint: currentCheckpoint,
            uiSettings: uiSettings,
            layoutMode: layoutMode,
            physicsConfig: physicsConfig
        };
        const result = await storageSet(AUTOSAVE_KEY, JSON.stringify(stateObj));
        if (result) showAutosaveIndicator();
    } catch (err) {
        console.warn('Autozapis niedostępny:', err);
    }
}

const debouncedAutosave = debounce(autosaveState, 600);

async function tryLoadAutosave() {
    try {
        const result = await storageGet(AUTOSAVE_KEY);
        if (result && result.value) {
            loadGameState(JSON.parse(result.value));
            return true;
        }
    } catch (missingAutosaveError) {}
    return false;
}

function resetGame() {
    showConfirm('Na pewno zacząć nową grę? Obecny postęp w tej przeglądarce zostanie usunięty.', async () => {
        try {
            await storageDelete(AUTOSAVE_KEY);
        } catch (err) {}

        nodes.clear();
        edges.clear();
        nodes.add(createStartNode());

        playerItems = createDefaultPlayerItems();
        nextItemId = 4;
        document.getElementById('gameTitle').value = 'Moja Gra Paragrafowa';

        currentCheckpoint = null;
        renderCheckpointInfo();

        uiSettings = createDefaultUiSettings();
        applyUiSettings();

        layoutMode = 'auto';
        physicsConfig = createDefaultPhysicsConfig();
        applyLayoutMode();
        syncLayoutModeUI();

        renderPlayerItems();
        selectedNodeId = START_NODE_ID;
        network.selectNodes([START_NODE_ID]);
        updatePanel();
        showToast('Rozpoczęto nową grę.');
    });
}

function sanitizeFilename(title) {
    // Keeps ASCII letters, digits and Polish diacritics; everything else becomes "_".
    return title.replace(/[^a-zA-Z0-9ąśćężźółŃĄŚĆĘŻŹÓŁ]/g, "_");
}

function downloadJson(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", url);
    downloadAnchor.setAttribute("download", filename);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
