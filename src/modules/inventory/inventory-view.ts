import { BaseElement } from '../../core/base-element';
import { t } from '../../core/i18n';
import { selectedNodeId } from '../../core/store/graph-state';
import { activePlaythroughId } from '../../core/store/playthroughs-state';
import type { PlayerItem, PlayerItemType, StatModifier } from '../../core/types';
import { showConfirm, showItemEditor } from '../shared-ui/modal';
import { playerItems } from './inventory-state';
import { setPlayerItems, loadInventoryForNode, selectResolvedStats, nextId, applyValueDelta } from './inventory';

interface SectionConfig {
  type: PlayerItemType;
  labelKey: string;
  addButtonId: string;
  addButtonKey: string;
  containerId: string;
  newItemNameKey: string;
}

const SECTIONS: Record<PlayerItemType, SectionConfig> = {
  stat: {
    type: 'stat',
    labelKey: 'panel.statsLabel',
    addButtonId: 'addStatBtn',
    addButtonKey: 'panel.addStat',
    containerId: 'statItemsContainer',
    newItemNameKey: 'item.defaultNewStatName',
  },
  item: {
    type: 'item',
    labelKey: 'panel.inventoryLabel',
    addButtonId: 'addItemBtn',
    addButtonKey: 'panel.addItem',
    containerId: 'playerItemsContainer',
    newItemNameKey: 'item.defaultNewItemName',
  },
};

export class InventoryViewElement extends BaseElement {
  private readonly pendingNames = new Map<number, string>();
  private editingItemId: number | null = null;
  private editingNodeId: number | null = null;

  constructor() {
    super();
    this.watch((onChange) => playerItems.subscribe(onChange));
    const reloadForCurrentNode = (onChange: () => void) => {
      this.commitPendingEdit();
      const nodeId = selectedNodeId.get();
      if (nodeId != null) loadInventoryForNode(nodeId);
      onChange();
    };
    this.watch((onChange) => selectedNodeId.subscribe(() => reloadForCurrentNode(onChange)));
    this.watch((onChange) => activePlaythroughId.subscribe(() => reloadForCurrentNode(onChange)));
  }

  private commitPendingEdit(): void {
    if (this.editingItemId == null) return;
    const id = this.editingItemId;
    const nodeId = this.editingNodeId;
    const pending = this.pendingNames.get(id);
    this.editingItemId = null;
    this.editingNodeId = null;
    this.pendingNames.delete(id);
    if (pending != null) this.updateItemName(id, pending, nodeId);
  }

  private get section(): SectionConfig {
    const attr = this.getAttribute('section');
    return SECTIONS[attr === 'stat' ? 'stat' : 'item'];
  }

  protected render(): void {
    if (this.editingItemId != null) return;
    const section = this.section;
    const items = playerItems.get().filter((item) => item.type === section.type);
    const resolvedStats = section.type === 'stat' ? selectResolvedStats() : [];

    this.shadow.innerHTML = `
      <style>
        :host { display: block; }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: var(--space-md, 12px);
        }
        .header > span:first-child {
          text-transform: uppercase;
          letter-spacing: 0.5px;
          font-size: var(--font-size-sm, 12px);
          color: var(--section-text-color, #a9c8db);
        }
        .btn-small-add {
          font: inherit;
          padding: 4px 10px;
          border-radius: 6px;
          border: none;
          background: var(--section-accent-color, #0288d1);
          color: #e9f5fd;
          cursor: pointer;
          touch-action: manipulation;
        }
        .btn-small-add:active { opacity: 0.7; }
        .item-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: var(--space-md, 12px);
          padding: var(--space-xs, 4px) 0;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }
        .item-row:last-child { border-bottom: none; }
        .item-row input[type="text"] {
          flex: 1;
          min-width: 0;
          font: inherit;
          border: none;
          background: none;
          color: var(--section-text-color, #a9c8db);
          padding: 0;
        }
        .item-controls { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
        .item-btn {
          font: inherit;
          width: 28px;
          height: 28px;
          padding: 0;
          border-radius: 4px;
          border: none;
          background: var(--section-accent-color, #0288d1);
          color: #e9f5fd;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          touch-action: manipulation;
        }
        .item-btn:active { opacity: 0.7; }
        .item-val { min-width: 24px; text-align: center; font-weight: bold; color: var(--section-text-color, #a9c8db); }
        .item-del { background: var(--color-danger, #c62828) !important; color: #fff; }
      </style>
      <div class="header">
        <span>${t(section.labelKey)}</span>
        <button type="button" class="btn-small-add" id="${section.addButtonId}">${t(section.addButtonKey)}</button>
      </div>
      <div id="${section.containerId}">
        ${items
          .map((item) => {
            const resolved = resolvedStats.find((s) => s.id === item.id);
            const valueDisplay = resolved && resolved.bonus !== 0 ? `${resolved.base}+${resolved.bonus}=${resolved.total}` : String(item.value);
            return `
          <div class="item-row" data-item-id="${item.id}">
            <input type="text" value="${item.name.replace(/"/g, '&quot;')}" placeholder="${t('panel.itemNamePlaceholder')}" data-action="name">
            <div class="item-controls">
              ${section.type === 'item' ? `<button type="button" class="item-btn" data-action="settings" title="${t('panel.itemSettings')}">⚙️</button>` : ''}
              <button type="button" class="item-btn" data-action="dec">-</button>
              <span class="item-val">${valueDisplay}</span>
              <button type="button" class="item-btn" data-action="inc">+</button>
              <button type="button" class="item-btn item-del" data-action="remove">✕</button>
            </div>
          </div>`;
          })
          .join('')}
      </div>
    `;

    this.shadow.getElementById(section.addButtonId)?.addEventListener('click', () => this.addItem(section.type, section.newItemNameKey));

    this.shadow.querySelectorAll<HTMLElement>(`#${section.containerId} [data-item-id]`).forEach((row) => {
      const id = Number(row.getAttribute('data-item-id'));
      const nameInput = row.querySelector<HTMLInputElement>('[data-action="name"]');
      nameInput?.addEventListener('focus', () => {
        this.editingItemId = id;
        this.editingNodeId = this.currentNodeId();
      });
      nameInput?.addEventListener('input', () => {
        this.pendingNames.set(id, nameInput.value);
      });
      nameInput?.addEventListener('blur', () => this.commitPendingEdit());
      row.querySelector('[data-action="dec"]')?.addEventListener('click', () => this.adjustItemValue(id, -1));
      row.querySelector('[data-action="inc"]')?.addEventListener('click', () => this.adjustItemValue(id, 1));
      row.querySelector('[data-action="remove"]')?.addEventListener('click', () => this.removeItem(id));
      row.querySelector('[data-action="settings"]')?.addEventListener('click', () => this.openItemEditor(id));
    });
  }

  private openItemEditor(id: number): void {
    this.commitPendingEdit();
    const item = playerItems.get().find((i) => i.id === id);
    if (!item) return;
    const statChoices = selectResolvedStats()
      .filter((s) => s.id !== item.id)
      .map((s) => ({ id: s.id, name: s.name }));
    showItemEditor(item.name, statChoices, item.modifiers ?? [], (modifiers) => this.updateItemModifiers(id, modifiers));
  }

  private updateItemModifiers(id: number, modifiers: StatModifier[]): void {
    const items = playerItems.get().map((i) => (i.id === id ? ({ ...i, modifiers } satisfies PlayerItem) : i));
    setPlayerItems(this.currentNodeId(), items);
  }

  private currentNodeId(): number | null {
    return selectedNodeId.get();
  }

  private addItem(type: PlayerItemType, newItemNameKey: string): void {
    const items = playerItems.get();
    setPlayerItems(this.currentNodeId(), [...items, { id: nextId(items), name: t(newItemNameKey), value: 1, type }]);
  }

  private removeItem(id: number): void {
    const item = playerItems.get().find((i) => i.id === id);
    showConfirm(t('confirm.removeItem', { name: item?.name ?? '' }), () => {
      setPlayerItems(
        this.currentNodeId(),
        playerItems.get().filter((i) => i.id !== id)
      );
    });
  }

  private updateItemName(id: number, name: string, nodeId: number | null = this.currentNodeId()): void {
    const items = playerItems.get().map((i) => (i.id === id ? { ...i, name } : i));
    setPlayerItems(nodeId, items);
  }

  private adjustItemValue(id: number, delta: number): void {
    const current = playerItems.get().find((i) => i.id === id);
    const commit = () => setPlayerItems(this.currentNodeId(), applyValueDelta(playerItems.get(), id, delta));

    if (current && current.type === 'item' && current.value + delta <= 0) {
      showConfirm(t('confirm.removeItem', { name: current.name }), commit);
      return;
    }
    commit();
  }
}

customElements.define('gt-inventory-view', InventoryViewElement);
