import { BaseElement } from '../../core/base-element';
import { t } from '../../core/i18n';
import { selectedNodeId, subscribeToDataSetChanges, nodes } from '../../core/store/graph-state';
import { activePlaythroughId, getActiveNodeState } from '../../core/store/playthroughs-state';
import { findingKindIcon, type FindingKind, type PlayerItem, type StatModifier } from '../../core/types';
import { showConfirm, showItemEditor } from '../shared-ui/modal';
import { selectResolvedStats } from './inventory';
import { getFindings, addFinding, removeFinding, updateFindingItem, applyFinding, canApplyFinding, createDefaultFindingItem } from './findings';

export class FindingsViewElement extends BaseElement {
  constructor() {
    super();
    this.watch((onChange) => selectedNodeId.subscribe(onChange));
    this.watch((onChange) => subscribeToDataSetChanges(nodes, onChange));
    this.watch((onChange) => activePlaythroughId.subscribe(onChange));
  }

  private currentNodeId(): number | null {
    return selectedNodeId.get();
  }

  protected render(): void {
    const nodeId = this.currentNodeId();
    const node = nodeId == null ? undefined : nodes.get(nodeId);
    const findings = node?.findingDefs ?? [];
    const inventory = (nodeId == null ? undefined : getActiveNodeState(nodeId)?.inventory) ?? [];

    this.shadow.innerHTML = `
      <style>
        :host { display: block; }
        .header {
          text-transform: uppercase;
          letter-spacing: 0.5px;
          font-size: var(--font-size-sm, 12px);
          color: var(--section-text-color, #8fbf9f);
          margin-bottom: var(--space-md, 12px);
        }
        .finding-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: var(--space-md, 12px);
          padding: var(--space-xs, 4px) 0;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }
        .finding-row:last-child { border-bottom: none; }
        .kind-icon { flex-shrink: 0; }
        .finding-row input[type="text"] {
          flex: 1;
          min-width: 0;
          font: inherit;
          border: none;
          background: none;
          color: var(--section-text-color, #8fbf9f);
          padding: 0;
        }
        .finding-controls { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
        .item-btn {
          font: inherit;
          width: 28px;
          height: 28px;
          padding: 0;
          border-radius: 4px;
          border: none;
          background: var(--section-accent-color, #2e7d5f);
          color: #eafff2;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          touch-action: manipulation;
        }
        .item-btn:active { opacity: 0.7; }
        .item-val { min-width: 20px; text-align: center; font-weight: bold; color: var(--section-text-color, #8fbf9f); }
        .kind-btn {
          font: inherit;
          padding: 4px 8px;
          border-radius: 6px;
          border: none;
          background: var(--section-accent-color, #2e7d5f);
          color: #eafff2;
          cursor: pointer;
          touch-action: manipulation;
        }
        .kind-btn:disabled { opacity: 0.35; cursor: default; }
        .kind-btn:not(:disabled):active { opacity: 0.7; }
        .item-del {
          font: inherit;
          width: 28px;
          height: 28px;
          padding: 0;
          border-radius: 4px;
          border: none;
          background: var(--color-danger, #c62828);
          color: #fff;
          cursor: pointer;
        }
        .add-row { display: flex; flex-wrap: wrap; gap: var(--space-xs, 4px); margin-top: var(--space-sm, 8px); }
        .add-btn {
          font: inherit;
          padding: 4px 10px;
          border-radius: 6px;
          border: none;
          background: var(--section-accent-color, #2e7d5f);
          color: #eafff2;
          cursor: pointer;
          touch-action: manipulation;
        }
        .add-btn:active { opacity: 0.7; }
        .empty { font-size: var(--font-size-sm, 12px); color: var(--section-text-color, #8fbf9f); opacity: 0.7; }
      </style>
      <div class="header">${t('panel.findingsLabel')}</div>
      ${
        findings.length === 0
          ? `<div class="empty">${t('panel.findingsEmpty')}</div>`
          : findings
              .map(
                (f) => `
        <div class="finding-row" data-finding-id="${f.id}">
          <span class="kind-icon">${findingKindIcon(f.kind)}</span>
          <input type="text" value="${f.item.name.replace(/"/g, '&quot;')}" data-action="name">
          <div class="finding-controls">
            ${f.item.type === 'item' ? `<button type="button" class="item-btn" data-action="settings" title="${t('panel.itemSettings')}">⚙️</button>` : ''}
            <button type="button" class="item-btn" data-action="dec">-</button>
            <span class="item-val">${f.item.value}</span>
            <button type="button" class="item-btn" data-action="inc">+</button>
            <button type="button" class="kind-btn" data-action="apply" title="${f.kind}" ${canApplyFinding(inventory, f) ? '' : 'disabled'}>⬇</button>
            <button type="button" class="item-del" data-action="remove">✕</button>
          </div>
        </div>`
              )
              .join('')
      }
      <div class="add-row">
        <button type="button" class="add-btn" data-add-kind="+EQ">${t('findings.kindGainItem')}</button>
        <button type="button" class="add-btn" data-add-kind="-EQ">${t('findings.kindLoseItem')}</button>
        <button type="button" class="add-btn" data-add-kind="+STATY">${t('findings.kindGainStat')}</button>
        <button type="button" class="add-btn" data-add-kind="-STATY">${t('findings.kindLoseStat')}</button>
      </div>
    `;

    if (nodeId == null) return;

    this.shadow.querySelectorAll<HTMLButtonElement>('[data-add-kind]').forEach((btn) => {
      const kind = btn.getAttribute('data-add-kind') as FindingKind;
      btn.addEventListener('click', () => addFinding(nodeId, kind, createDefaultFindingItem(kind)));
    });

    this.shadow.querySelectorAll<HTMLElement>('[data-finding-id]').forEach((row) => {
      const findingId = Number(row.getAttribute('data-finding-id'));
      const finding = findings.find((f) => f.id === findingId)!;
      const nameInput = row.querySelector<HTMLInputElement>('[data-action="name"]');
      const adjustValue = (delta: number) => updateFindingItem(nodeId, findingId, { ...finding.item, value: Math.max(0, finding.item.value + delta) });

      nameInput?.addEventListener('change', () => updateFindingItem(nodeId, findingId, { ...finding.item, name: nameInput.value }));
      row.querySelector('[data-action="settings"]')?.addEventListener('click', () => this.openItemEditor(nodeId, finding.item));

      row.querySelector('[data-action="dec"]')?.addEventListener('click', () => adjustValue(-1));
      row.querySelector('[data-action="inc"]')?.addEventListener('click', () => adjustValue(1));
      row.querySelector('[data-action="apply"]')?.addEventListener('click', () => applyFinding(finding));
      row.querySelector('[data-action="remove"]')?.addEventListener('click', () => {
        showConfirm(t('confirm.removeFinding', { name: finding.item.name }), () => removeFinding(nodeId, findingId));
      });
    });
  }

  private openItemEditor(nodeId: number, item: PlayerItem): void {
    const findings = getFindings(nodeId);
    const finding = findings.find((f) => f.item.id === item.id);
    if (!finding) return;
    const statChoices = selectResolvedStats()
      .filter((s) => s.id !== item.id)
      .map((s) => ({ id: s.id, name: s.name }));
    showItemEditor(item.name, statChoices, item.modifiers ?? [], (modifiers: StatModifier[]) => updateFindingItem(nodeId, finding.id, { ...item, modifiers }));
  }
}

customElements.define('gt-findings-view', FindingsViewElement);
