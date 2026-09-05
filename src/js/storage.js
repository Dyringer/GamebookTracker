// Picks a storage backend at runtime: localStorageBackend when opened as a local file or when
// the save API turns out to be unreachable (e.g. hosted on a plain static server without it),
// apiStorageBackend otherwise. Callers only ever see storageGet/storageSet/storageDelete below.
let activeStorageBackend = null;

async function resolveStorageBackend() {
    if (location.protocol === 'file:') return localStorageBackend;

    try {
        await apiStorageBackend.get(ACTIVE_GAME_KEY);
        return apiStorageBackend;
    } catch (err) {
        console.warn('Save API niedostępne, używam localStorage:', err);
        return localStorageBackend;
    }
}

async function getStorageBackend() {
    if (!activeStorageBackend) {
        activeStorageBackend = resolveStorageBackend();
    }
    return activeStorageBackend;
}

async function storageGet(key) {
    const backend = await getStorageBackend();
    return backend.get(key);
}

async function storageSet(key, value) {
    const backend = await getStorageBackend();
    return backend.set(key, value);
}

async function storageDelete(key) {
    const backend = await getStorageBackend();
    return backend.delete(key);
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
        const activeId = await getActiveGameId();
        if (!activeId) return;

        const title = document.getElementById('gameTitle').value.trim() || defaultGameTitle();
        const stateObj = buildSaveObject({ gameTitle: title });
        await storageSet(gameSaveKey(activeId), JSON.stringify(stateObj));
        showAutosaveIndicator();
        await touchActiveGameRegistryEntry(activeId, stateObj);
    } catch (err) {
        console.warn('Autozapis niedostępny:', err);
    }
}

const debouncedAutosave = debounce(autosaveState, 600);

async function tryLoadAutosave() {
    const activeId = await getActiveGameId();
    if (!activeId) return false;

    const value = await storageGet(gameSaveKey(activeId));
    if (!value) return false;

    loadGameState(JSON.parse(value));
    return true;
}

function sanitizeFilename(title) {
    // Keeps ASCII letters, digits and Polish diacritics; everything else becomes "_".
    return title.replace(/[^a-zA-Z0-9ąśćężźółŃĄŚĆĘŻŹÓŁ]/g, '_');
}

function downloadJson(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', url);
    downloadAnchor.setAttribute('download', filename);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
