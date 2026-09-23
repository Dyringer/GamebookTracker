import { BaseElement } from '../../core/base-element';
import { t } from '../../core/i18n';
import { selectedNodeId, subscribeToDataSetChanges, edges, getIncomingNodeIds } from '../../core/store/graph-state';
import { activePlaythroughId } from '../../core/store/playthroughs-state';
import { copyInventoryFromNode } from './inventory';

export class CopyFromViewElement extends BaseElement {
  constructor() {
    super();
    this.watch((onChange) => selectedNodeId.subscribe(onChange));
    this.watch((onChange) => subscribeToDataSetChanges(edges, onChange));
    this.watch((onChange) => activePlaythroughId.subscribe(onChange));
  }

  protected render(): void {
    const nodeId = selectedNodeId.get();
    const sourceIds = nodeId == null ? [] : getIncomingNodeIds(nodeId);

    this.shadow.innerHTML = `
      <style>
        :host { display: block; }
        .header {
          text-transform: uppercase;
          letter-spacing: 0.5px;
          font-size: var(--font-size-sm, 12px);
          color: var(--section-text-color, #c9b38a);
          margin-bottom: var(--space-md, 12px);
        }
        .buttons { display: flex; flex-wrap: wrap; gap: var(--space-xs, 4px); }
        .copy-btn {
          font: inherit;
          padding: 4px 10px;
          border-radius: 6px;
          border: none;
          background: var(--section-accent-color, #8d6e35);
          color: #fff6e3;
          cursor: pointer;
          touch-action: manipulation;
        }
        .copy-btn:active { opacity: 0.7; }
        .empty {
          font-size: var(--font-size-sm, 12px);
          color: var(--section-text-color, #c9b38a);
          opacity: 0.7;
        }
      </style>
      <div class="header">${t('panel.copyFromLabel')}</div>
      ${
        sourceIds.length === 0
          ? `<div class="empty">${t('panel.copyFromEmpty')}</div>`
          : `<div class="buttons">
              ${sourceIds.map((id) => `<button type="button" class="copy-btn" data-source-id="${id}">${id}</button>`).join('')}
            </div>`
      }
    `;

    if (nodeId == null) return;
    this.shadow.querySelectorAll<HTMLButtonElement>('[data-source-id]').forEach((btn) => {
      const sourceId = Number(btn.getAttribute('data-source-id'));
      btn.addEventListener('click', () => copyInventoryFromNode(sourceId, nodeId));
    });
  }
}

customElements.define('gt-copy-from-view', CopyFromViewElement);
