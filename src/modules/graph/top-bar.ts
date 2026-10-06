import { BaseElement } from '../../core/base-element';
import { t } from '../../core/i18n';
import { nodes, edges, subscribeToDataSetChanges } from '../../core/store/graph-state';
import { statsOverlayTrigger, optionsViewTrigger, graphFitViewTrigger, graphFocusNodeTrigger } from '../../core/ui-triggers';
import { showToast } from '../shared-ui/toast';
import { showScreen } from '../../core/screen';
import { playthroughs, activePlaythroughId, switchActivePlaythrough } from '../../core/store/playthroughs-state';
import { totalParagraphs } from '../../core/store/game-meta-state';
import { computeProgress } from '../../core/progress';

export type BackToMenuListener = () => void;
const backToMenuListeners = new Set<BackToMenuListener>();

export function onBackToMenu(listener: BackToMenuListener): () => void {
  backToMenuListeners.add(listener);
  return () => backToMenuListeners.delete(listener);
}

export class TopBarElement extends BaseElement {
  constructor() {
    super();
    this.watch((onChange) => subscribeToDataSetChanges(nodes, onChange));
    this.watch((onChange) => playthroughs.subscribe(onChange));
    this.watch((onChange) => activePlaythroughId.subscribe(onChange));
    this.watch((onChange) => totalParagraphs.subscribe(onChange));
  }

  protected render(): void {
    const progress = computeProgress(nodes.get(), edges.get(), totalParagraphs.get());
    const totalSuffix = progress.hasDeclaredTotal ? `<span class="stat-total">/ ${progress.total} · ${progress.percent}%</span>` : '';
    const undiscoveredItem = progress.hasDeclaredTotal
      ? `<span class="stat-item"><span class="dot dot-undiscovered"></span>${t('topbar.undiscovered')} <strong>${progress.undiscovered}</strong></span>`
      : '';
    const allPlaythroughs = playthroughs.get();

    this.shadow.innerHTML = `
      <style>
        :host {
          position: absolute;
          top: 12px;
          left: 12px;
          right: 12px;
          z-index: 5;
          pointer-events: none;
        }
        .top-bar {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 4px;
          flex-wrap: nowrap;
        }
        .top-bar-left { display: flex; flex-direction: column; gap: 4px; min-width: 0; flex-shrink: 1; }
        #layerSelect {
          align-self: flex-start;
          pointer-events: auto;
          font: inherit;
          padding: 4px 6px;
          border-radius: 6px;
          border: 1px solid var(--color-border, #333);
          background: var(--color-surface-alt, #262626);
          color: var(--color-text, #eee);
          max-width: 160px;
          cursor: pointer;
        }
        .stats-overlay-trigger {
          display: flex;
          flex-direction: column;
          gap: 2px;
          padding: 6px 8px;
          border-radius: 8px;
          cursor: pointer;
          pointer-events: auto;
          border: none;
          color: inherit;
          font: inherit;
          text-align: left;
          flex-shrink: 1;
          min-width: 0;
        }
        .stat-item { display: flex; align-items: center; gap: 4px; font-size: var(--font-size-sm, 12px); color: #ccc; white-space: nowrap; }
        .stat-item strong { color: #fff; font-size: var(--font-size-md, 14px); }
        .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; flex-shrink: 0; }
        .dot-explored { background: #9e9e9e; }
        .dot-unexplored { background: #424242; }
        .dot-undiscovered { border: 1px solid #424242; box-sizing: border-box; }
        .stat-total { color: #999; }
        .top-bar-right { display: flex; align-items: center; gap: 4px; pointer-events: none; flex-shrink: 0; }
        #search-box {
          display: flex;
          gap: 2px;
          pointer-events: auto;
        }
        input[type="number"] {
          width: 56px;
          font: inherit;
          padding: 4px 6px;
          border-radius: 6px;
          border: 1px solid var(--color-border, #333);
          background: var(--color-surface-alt, #262626);
          color: var(--color-text, #eee);
        }
        button {
          font: inherit;
          padding: 4px 6px;
          border-radius: 6px;
          border: none;
          background: none;
          color: var(--color-text, #eee);
          cursor: pointer;
          pointer-events: auto;
        }
      </style>
      <div class="top-bar">
        <div class="top-bar-left">
          <select id="layerSelect" title="${t('playthroughs.selectTitle')}" style="display:${allPlaythroughs.length > 1 ? '' : 'none'}">
            ${allPlaythroughs.map((p) => `<option value="${p.id}" ${p.id === activePlaythroughId.get() ? 'selected' : ''}>${p.name || t('playthroughs.defaultFirstName')}</option>`).join('')}
          </select>
          <button class="stats-overlay-trigger" data-action="open-stats" title="${t('topbar.statsTitle')}">
            <span class="stat-item"><span class="dot dot-explored"></span>${t('topbar.explored')} <strong>${progress.explored}</strong>${totalSuffix}</span>
            <span class="stat-item"><span class="dot dot-unexplored"></span>${t('topbar.unexplored')} <strong>${progress.unexplored}</strong></span>
            ${undiscoveredItem}
          </button>
        </div>
        <div class="top-bar-right">
          <div id="search-box">
            <input type="number" id="searchInput" placeholder="${t('topbar.searchPlaceholder')}" pattern="[0-9]*" inputmode="numeric">
            <button data-action="search">${t('topbar.searchBtn')}</button>
          </div>
          <button data-action="back-to-menu" title="${t('topbar.backToMenuTitle')}">🗂️</button>
          <button data-action="open-findings-list" title="${t('topbar.findingsListTitle')}">🎒</button>
          <button data-action="open-options" title="${t('topbar.optionsTitle')}">⚙️</button>
          <button data-action="fit-view" title="${t('topbar.fitViewTitle')}">🎯</button>
        </div>
      </div>
    `;

    this.shadow.getElementById('layerSelect')?.addEventListener('change', (e) => {
      switchActivePlaythrough((e.target as HTMLSelectElement).value);
    });
    this.shadow.querySelector('[data-action="open-stats"]')?.addEventListener('click', () => statsOverlayTrigger.invoke());
    this.shadow.querySelector('[data-action="fit-view"]')?.addEventListener('click', () => graphFitViewTrigger.invoke());
    this.shadow.querySelector('[data-action="open-options"]')?.addEventListener('click', () => optionsViewTrigger.invoke());
    this.shadow.querySelector('[data-action="back-to-menu"]')?.addEventListener('click', () => {
      for (const listener of backToMenuListeners) listener();
    });
    this.shadow.querySelector('[data-action="open-findings-list"]')?.addEventListener('click', () => showScreen('findings-list'));

    const searchInput = this.shadow.getElementById('searchInput') as HTMLInputElement;
    const doSearch = () => this.search(searchInput.value);
    this.shadow.querySelector('[data-action="search"]')?.addEventListener('click', doSearch);
    searchInput?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') doSearch();
    });
  }

  private search(rawValue: string): void {
    const targetId = parseInt(rawValue, 10);
    if (Number.isNaN(targetId)) return;

    if (nodes.get(targetId)) {
      graphFocusNodeTrigger.invoke(targetId);
    } else {
      showToast(t('toast.paragraphNotFound', { id: targetId }));
    }
  }
}

customElements.define('gt-top-bar', TopBarElement);
