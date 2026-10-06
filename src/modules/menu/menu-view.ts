import { BaseElement } from '../../core/base-element';
import { t, getLocale } from '../../core/i18n';
import { showConfirm, showPrompt } from '../shared-ui/modal';
import { escapeHtml } from '../shared-ui/dom';
import {
  loadRegistry,
  createNewGame,
  deleteGame,
  renameGame,
  duplicateGame,
  switchToGame,
} from './games';
import { exportGame, importDataFromFile } from './io';
import { progressPercent } from '../../core/progress';
import type { GameRegistryEntry } from '../../core/types';

function formatLastPlayed(timestamp: number | undefined): string {
  if (!timestamp) return t('menu.neverPlayed');
  const date = new Date(timestamp);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const datePart = isToday ? t('menu.today') : date.toLocaleDateString(getLocale());
  const timePart = date.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
  return `${datePart}, ${timePart}`;
}

interface PopoverAction {
  action: string;
  label: string;
  onClick: () => void;
}

export class MenuViewElement extends BaseElement {
  private registry: GameRegistryEntry[] = [];
  private activePopover: HTMLElement | null = null;
  private activePopoverCloseHandler: ((event: MouseEvent) => void) | null = null;

  connectedCallback(): void {
    super.connectedCallback();
    void this.refresh();
  }

  async refresh(): Promise<void> {
    this.registry = await loadRegistry();
    this.registry.sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0));
    this.render();
  }

  protected render(): void {
    this.shadow.innerHTML = `
      <style>
        :host { display: block; height: 100%; overflow-y: auto; padding: var(--space-lg, 16px); }
        .menu-header { margin-bottom: var(--space-lg, 16px); }
        .game-menu-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--space-md, 12px); }
        .game-tile {
          position: relative;
          background: var(--color-surface, #1e1e1e);
          border: 1px solid var(--color-border, #333);
          border-radius: 8px;
          padding: var(--space-md, 12px);
          cursor: pointer;
        }
        .game-tile-new { display: flex; flex-direction: column; align-items: center; justify-content: center; color: var(--color-text-muted, #999); }
        .game-tile-new-icon { font-size: 32px; }
        .game-tile-title { font-weight: bold; margin-bottom: 4px; word-break: break-word; }
        .game-tile-meta, .game-tile-stats { font-size: var(--font-size-sm, 12px); color: var(--color-text-muted, #999); }
        .tile-menu-btn {
          position: absolute;
          top: 4px;
          right: 4px;
          background: none;
          border: none;
          color: var(--color-text-muted, #999);
          font-size: var(--font-size-lg, 16px);
          cursor: pointer;
          padding: 4px 8px;
        }
        input[type="file"] { display: none; }
      </style>
      <div class="menu-header"><h1>${t('menu.title')}</h1></div>
      <div class="game-menu-grid" id="gameMenuGrid"></div>
      <input type="file" id="importFileMenu" accept="application/json">
    `;

    const grid = this.shadow.getElementById('gameMenuGrid')!;

    this.registry.forEach((entry) => {
      const stats = entry.stats || { total: 0, explored: 0 };
      const tile = document.createElement('div');
      tile.className = 'game-tile';
      tile.innerHTML = `
        <button class="tile-menu-btn" title="${t('menu.tileOptions')}">⋮</button>
        <div class="game-tile-title">${escapeHtml(entry.title)}</div>
        <div class="game-tile-meta">${formatLastPlayed(entry.lastPlayed)}</div>
        <div class="game-tile-stats">${t('menu.tileStats', { explored: stats.explored, total: stats.total, percent: progressPercent(stats.explored, stats.total) })}</div>
      `;
      tile.addEventListener('click', () => void switchToGame(entry.id));

      const menuBtn = tile.querySelector('.tile-menu-btn') as HTMLButtonElement;
      menuBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        this.openTileActionsMenu(menuBtn, entry.id, entry.title);
      });

      grid.appendChild(tile);
    });

    const newTile = document.createElement('div');
    newTile.className = 'game-tile game-tile-new';
    newTile.innerHTML = `<div class="game-tile-new-icon">+</div><div class="game-tile-title">${t('menu.newGameTile')}</div>`;
    newTile.addEventListener('click', () => this.openNewGameChoiceMenu(newTile));
    grid.appendChild(newTile);

    const importInput = this.shadow.getElementById('importFileMenu') as HTMLInputElement;
    importInput.addEventListener('change', (event) => {
      const file = (event.target as HTMLInputElement).files?.[0];
      if (file) importDataFromFile(file);
      importInput.value = '';
    });
  }

  private closeAllTileMenus(): void {
    this.activePopover?.remove();
    this.activePopover = null;
    if (this.activePopoverCloseHandler) {
      this.shadow.removeEventListener('click', this.activePopoverCloseHandler as EventListener);
      this.activePopoverCloseHandler = null;
    }
  }

  private openPopover(anchorEl: HTMLElement, actions: PopoverAction[], align: 'left' | 'right' = 'left'): void {
    this.closeAllTileMenus();

    const popover = document.createElement('div');
    popover.className = 'tile-actions-popover';
    popover.style.cssText =
      'position:fixed;background:var(--color-surface-alt,#262626);border:1px solid var(--color-border,#333);border-radius:6px;padding:4px;display:flex;flex-direction:column;z-index:1200;';
    popover.innerHTML = actions
      .map((a) => `<button data-action="${a.action}" style="text-align:left;background:none;border:none;color:var(--color-text,#eee);padding:6px 10px;font:inherit;cursor:pointer;">${a.label}</button>`)
      .join('');

    actions.forEach((a) => {
      const btn = popover.querySelector<HTMLButtonElement>(`[data-action="${a.action}"]`)!;
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        this.closeAllTileMenus();
        a.onClick();
      });
    });

    this.shadow.appendChild(popover);
    this.activePopover = popover;

    const rect = anchorEl.getBoundingClientRect();
    popover.style.top = `${rect.bottom + 4}px`;
    popover.style.left =
      align === 'right' ? `${Math.max(8, rect.right - popover.offsetWidth)}px` : `${Math.max(8, Math.min(rect.left, window.innerWidth - popover.offsetWidth - 8))}px`;

    this.activePopoverCloseHandler = (event: MouseEvent) => {
      if (!popover.contains(event.target as Node)) this.closeAllTileMenus();
    };
    setTimeout(() => this.shadow.addEventListener('click', this.activePopoverCloseHandler as EventListener), 0);
  }

  private openNewGameChoiceMenu(anchorEl: HTMLElement): void {
    this.openPopover(anchorEl, [
      {
        action: 'blank',
        label: t('menu.choiceBlank'),
        onClick: () => {
          showPrompt(t('menu.newGamePromptTitle'), '', async (title) => {
            const id = await createNewGame(title);
            await switchToGame(id);
          });
        },
      },
      {
        action: 'import',
        label: t('menu.choiceImport'),
        onClick: () => (this.shadow.getElementById('importFileMenu') as HTMLInputElement).click(),
      },
    ]);
  }

  private openTileActionsMenu(anchorBtn: HTMLElement, gameId: string, gameTitle: string): void {
    this.openPopover(
      anchorBtn,
      [
        {
          action: 'rename',
          label: t('menu.actionRename'),
          onClick: () => {
            showPrompt(t('menu.renamePromptTitle'), gameTitle || '', async (title) => {
              await renameGame(gameId, title);
              await this.refresh();
            });
          },
        },
        {
          action: 'duplicate',
          label: t('menu.actionDuplicate'),
          onClick: async () => {
            await duplicateGame(gameId);
            await this.refresh();
          },
        },
        {
          action: 'export',
          label: t('menu.actionExport'),
          onClick: () => void exportGame(gameId),
        },
        {
          action: 'delete',
          label: t('menu.actionDelete'),
          onClick: () => {
            showConfirm(t('menu.confirmDeleteGame'), async () => {
              await deleteGame(gameId);
              await this.refresh();
            });
          },
        },
      ],
      'right'
    );
  }
}

customElements.define('gt-menu-view', MenuViewElement);
