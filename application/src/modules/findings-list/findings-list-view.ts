import { BaseElement } from '../../core/base-element';
import { t } from '../../core/i18n';
import { nodes, subscribeToDataSetChanges } from '../../core/store/graph-state';
import { selectNode } from '../graph/graph-actions';
import { showScreen } from '../../core/screen';
import { graphFocusNodeTrigger } from '../../core/ui-triggers';
import { escapeHtml } from '../shared-ui/dom';
import { findingKindIcon } from '../../core/types';
import type { FindingsSortMode } from './findings-list';
import { collectFindingRows, countByKind, filterFindingRows, sortFindingRows } from './findings-list';

export class FindingsListViewElement extends BaseElement {
  private searchQuery = '';
  private sortMode: FindingsSortMode = 'paragraph';

  constructor() {
    super();
    this.watch((onChange) => subscribeToDataSetChanges(nodes, onChange));
  }

  reset(): void {
    this.searchQuery = '';
    this.sortMode = 'paragraph';
    this.render();
  }

  protected render(): void {
    const allRows = collectFindingRows(nodes.get());
    const counts = countByKind(allRows);
    const visibleRows = sortFindingRows(filterFindingRows(allRows, this.searchQuery), this.sortMode);

    this.shadow.innerHTML = `
      <style>
        :host { display: block; width: 100%; height: 100%; overflow-y: auto; background: var(--color-bg, #121212); color: var(--color-text, #eee); box-sizing: border-box; }
        .header {
          position: sticky;
          top: 0;
          display: flex;
          align-items: center;
          gap: var(--space-md, 12px);
          padding: var(--space-md, 12px) var(--space-lg, 16px);
          background: var(--color-surface, #1e1e1e);
          border-bottom: 1px solid var(--color-border, #333);
          z-index: 1;
        }
        .header h1 { flex: 1; min-width: 0; font-size: var(--font-size-lg, 16px); margin: 0; }
        button, select, input {
          font: inherit;
          padding: 6px 12px;
          border-radius: 6px;
          border: none;
          background: var(--color-surface-alt, #262626);
          color: var(--color-text, #eee);
          cursor: pointer;
          box-sizing: border-box;
        }
        input[type="text"] { cursor: text; border: 1px solid var(--color-border, #333); }
        .toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--space-md, 12px);
          padding: 0 var(--space-lg, 16px) var(--space-md, 12px);
        }
        #searchInput { flex: 1; min-width: 160px; }
        @media (max-width: 480px) {
          .toolbar { flex-direction: column; align-items: stretch; }
          #searchInput, #sortSelect { width: 100%; min-width: 0; }
        }
        .counts {
          display: flex;
          flex-wrap: wrap;
          gap: var(--space-sm, 8px);
          padding: 0 var(--space-lg, 16px) var(--space-md, 12px);
        }
        .count-badge { font-size: var(--font-size-sm, 12px); padding: 3px 10px; border-radius: 10px; background: #0e2417; color: #8fbf9f; border: 1px solid #24573a; }
        .list { padding: 0 var(--space-lg, 16px) var(--space-lg, 16px); display: flex; flex-direction: column; gap: var(--space-sm, 8px); }
        .empty { color: var(--color-text-muted, #999); padding: var(--space-lg, 16px); }
        .entry {
          display: flex;
          align-items: center;
          gap: var(--space-md, 12px);
          background: var(--color-surface, #1e1e1e);
          border: 1px solid var(--color-border, #333);
          border-radius: 8px;
          padding: var(--space-sm, 8px) var(--space-md, 12px);
          cursor: pointer;
        }
        .entry:hover { border-color: var(--color-primary, #0288d1); }
        .entry-id { font-weight: bold; color: #fbc02d; flex-shrink: 0; }
        .entry-kind { font-size: var(--font-size-sm, 12px); padding: 2px 8px; border-radius: 10px; background: #0e2417; color: #8fbf9f; border: 1px solid #24573a; flex-shrink: 0; }
        .entry-item { flex: 1; min-width: 0; }
        .entry-comment { color: var(--color-text-muted, #999); font-size: var(--font-size-sm, 12px); flex-shrink: 0; max-width: 40%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      </style>
      <div class="header">
        <button type="button" data-action="back">← ${t('findingsList.back')}</button>
        <h1>${t('findingsList.title')}</h1>
      </div>
      <div class="toolbar">
        <input type="text" id="searchInput" placeholder="${t('findingsList.searchPlaceholder')}" value="${escapeHtml(this.searchQuery)}">
        <select id="sortSelect">
          <option value="paragraph" ${this.sortMode === 'paragraph' ? 'selected' : ''}>${t('findingsList.sortByParagraph')}</option>
          <option value="kind" ${this.sortMode === 'kind' ? 'selected' : ''}>${t('findingsList.sortByKind')}</option>
        </select>
      </div>
      <div class="counts">
        <span class="count-badge">+EQ: ${counts['+EQ']}</span>
        <span class="count-badge">-EQ: ${counts['-EQ']}</span>
        <span class="count-badge">+STATY: ${counts['+STATY']}</span>
        <span class="count-badge">-STATY: ${counts['-STATY']}</span>
      </div>
      ${
        visibleRows.length === 0
          ? `<div class="empty">${t(allRows.length === 0 ? 'findingsList.empty' : 'findingsList.noMatches')}</div>`
          : `<div class="list">
              ${visibleRows
                .map(
                  (row, index) => `
                <div class="entry" data-row-index="${index}">
                  <span class="entry-id">#${row.nodeId}</span>
                  <span class="entry-kind">${row.kind}</span>
                  <span class="entry-item">${findingKindIcon(row.kind)} ${escapeHtml(row.itemName)} (${row.itemValue})</span>
                  <span class="entry-comment">${escapeHtml(row.comment)}</span>
                </div>`
                )
                .join('')}
            </div>`
      }
    `;

    this.shadow.querySelector('[data-action="back"]')?.addEventListener('click', () => showScreen('graph'));

    const searchInput = this.shadow.getElementById('searchInput') as HTMLInputElement;
    searchInput?.addEventListener('input', () => {
      this.searchQuery = searchInput.value;
      const cursorPos = searchInput.selectionStart;
      this.render();
      const newInput = this.shadow.getElementById('searchInput') as HTMLInputElement;
      newInput?.focus();
      newInput?.setSelectionRange(cursorPos, cursorPos);
    });

    this.shadow.getElementById('sortSelect')?.addEventListener('change', (e) => {
      this.sortMode = (e.target as HTMLSelectElement).value as FindingsSortMode;
      this.render();
    });

    this.shadow.querySelectorAll<HTMLElement>('[data-row-index]').forEach((entry) => {
      const row = visibleRows[Number(entry.getAttribute('data-row-index'))]!;
      entry.addEventListener('click', () => {
        showScreen('graph');
        selectNode(row.nodeId);
        graphFocusNodeTrigger.invoke(row.nodeId);
      });
    });
  }
}

customElements.define('gt-findings-list-view', FindingsListViewElement);
