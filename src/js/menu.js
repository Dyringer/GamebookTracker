let currentScreen = null;

function showScreen(screen) {
    currentScreen = screen;
    document.getElementById('menuScreen').style.display = screen === 'menu' ? 'flex' : 'none';
    document.getElementById('graphScreen').style.display = screen === 'graph' ? 'flex' : 'none';
}

function getCurrentScreen() {
    return currentScreen;
}

function formatLastPlayed(timestamp) {
    if (!timestamp) return t('menu.neverPlayed');
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    const datePart = isToday ? t('menu.today') : date.toLocaleDateString(getLocale());
    const timePart = date.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
    return `${datePart}, ${timePart}`;
}

let activePopoverCloseHandler = null;

function closeAllTileMenus() {
    document.querySelectorAll('.tile-actions-popover').forEach(el => el.remove());
    if (activePopoverCloseHandler) {
        document.removeEventListener('click', activePopoverCloseHandler);
        activePopoverCloseHandler = null;
    }
}

function openPopover(anchorEl, actions, { align = 'left' } = {}) {
    closeAllTileMenus();

    const popover = document.createElement('div');
    popover.className = 'tile-actions-popover';
    popover.innerHTML = actions.map(a => `<button data-action="${a.action}">${a.label}</button>`).join('');

    actions.forEach(a => {
        popover.querySelector(`[data-action="${a.action}"]`).onclick = (event) => {
            event.stopPropagation();
            closeAllTileMenus();
            a.onClick();
        };
    });

    document.body.appendChild(popover);
    const rect = anchorEl.getBoundingClientRect();
    popover.style.top = `${rect.bottom + 4}px`;
    popover.style.left = align === 'right'
        ? `${Math.max(8, rect.right - popover.offsetWidth)}px`
        : `${Math.max(8, Math.min(rect.left, window.innerWidth - popover.offsetWidth - 8))}px`;

    activePopoverCloseHandler = function handler(event) {
        if (!popover.contains(event.target)) closeAllTileMenus();
    };
    setTimeout(() => document.addEventListener('click', activePopoverCloseHandler), 0);
}

async function renderGameMenu() {
    const registry = await loadRegistry();
    registry.sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0));

    const grid = document.getElementById('gameMenuGrid');
    grid.innerHTML = '';

    registry.forEach(entry => {
        const tile = document.createElement('div');
        tile.className = 'game-tile';
        tile.onclick = () => switchToGame(entry.id);

        const stats = entry.stats || { total: 0, explored: 0 };
        tile.innerHTML = `
            <button class="tile-menu-btn" title="${t('menu.tileOptions')}">⋮</button>
            <div class="game-tile-title">${escapeHtml(entry.title)}</div>
            <div class="game-tile-meta">${formatLastPlayed(entry.lastPlayed)}</div>
            <div class="game-tile-stats">${t('menu.tileStats', { explored: stats.explored, total: stats.total })}</div>
        `;

        const menuBtn = tile.querySelector('.tile-menu-btn');
        menuBtn.onclick = (event) => {
            event.stopPropagation();
            openTileActionsMenu(menuBtn, entry.id, entry.title);
        };

        grid.appendChild(tile);
    });

    const newTile = document.createElement('div');
    newTile.className = 'game-tile game-tile-new';
    newTile.innerHTML = `<div class="game-tile-new-icon">+</div><div class="game-tile-title">${t('menu.newGameTile')}</div>`;
    newTile.onclick = (event) => openNewGameChoiceMenu(newTile, event);
    grid.appendChild(newTile);
}

function openNewGameChoiceMenu(anchorEl) {
    openPopover(anchorEl, [
        {
            action: 'blank',
            label: t('menu.choiceBlank'),
            onClick: () => openGameNamePrompt(t('menu.newGamePromptTitle'), '', async (title) => {
                const id = await createNewGame(title);
                await switchToGame(id);
            })
        },
        {
            action: 'import',
            label: t('menu.choiceImport'),
            onClick: () => document.getElementById('importFileMenu').click()
        }
    ]);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function escapeHtmlAttr(text) {
    return escapeHtml(text).replace(/"/g, '&quot;');
}

function openTileActionsMenu(anchorBtn, gameId, gameTitle) {
    openPopover(anchorBtn, [
        {
            action: 'rename',
            label: t('menu.actionRename'),
            onClick: () => openGameNamePrompt(t('menu.renamePromptTitle'), gameTitle || '', async (title) => {
                await renameGame(gameId, title);
                renderGameMenu();
            })
        },
        {
            action: 'duplicate',
            label: t('menu.actionDuplicate'),
            onClick: async () => {
                await duplicateGame(gameId);
                renderGameMenu();
            }
        },
        {
            action: 'export',
            label: t('menu.actionExport'),
            onClick: () => exportGame(gameId)
        },
        {
            action: 'delete',
            label: t('menu.actionDelete'),
            onClick: () => showConfirm(t('menu.confirmDeleteGame'), async () => {
                await deleteGame(gameId);
                renderGameMenu();
            })
        }
    ], { align: 'right' });
}

function openGameNamePrompt(title, initialValue, onConfirm) {
    const overlay = document.getElementById('gameNameOverlay');
    const titleEl = document.getElementById('gameNamePromptTitle');
    const input = document.getElementById('gameNameInput');
    const confirmBtn = document.getElementById('gameNameConfirmBtn');
    const cancelBtn = document.getElementById('gameNameCancelBtn');

    titleEl.textContent = title;
    input.value = initialValue;
    overlay.style.display = 'flex';
    input.focus();
    input.select();

    function cleanup() {
        overlay.style.display = 'none';
        confirmBtn.removeEventListener('click', handleConfirm);
        cancelBtn.removeEventListener('click', handleCancel);
        input.removeEventListener('keydown', handleKeydown);
    }
    function handleConfirm() {
        const value = input.value.trim();
        cleanup();
        if (value) onConfirm(value);
    }
    function handleCancel() { cleanup(); }
    function handleKeydown(event) {
        if (event.key === 'Enter') handleConfirm();
        if (event.key === 'Escape') handleCancel();
    }

    confirmBtn.addEventListener('click', handleConfirm);
    cancelBtn.addEventListener('click', handleCancel);
    input.addEventListener('keydown', handleKeydown);
}

async function backToMenu() {
    await autosaveState();
    showScreen('menu');
    renderGameMenu();
}
