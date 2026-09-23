import { BaseElement } from '../../core/base-element';
import { t } from '../../core/i18n';
import type { StatModifier } from '../../core/types';

const OVERLAY_STYLE = `
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2000;
  }
  .box {
    background: var(--color-surface, #1e1e1e);
    color: var(--color-text, #eee);
    border-radius: 8px;
    padding: var(--space-lg, 16px);
    min-width: 260px;
    max-width: 90vw;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-sm, 8px);
    margin-top: var(--space-lg, 16px);
  }
  button {
    font: inherit;
    padding: var(--space-sm, 8px) var(--space-md, 12px);
    border-radius: 6px;
    border: none;
    cursor: pointer;
  }
  .btn-cancel { background: var(--color-surface-alt, #262626); color: var(--color-text, #eee); }
  .btn-confirm { background: var(--color-danger, #c62828); color: #fff; }
  .btn-ok { background: var(--color-primary, #0288d1); color: #fff; }
  input {
    font: inherit;
    width: 100%;
    box-sizing: border-box;
    padding: var(--space-sm, 8px);
    margin-top: var(--space-sm, 8px);
    border-radius: 6px;
    border: 1px solid var(--color-border, #333);
    background: var(--color-surface-alt, #262626);
    color: var(--color-text, #eee);
  }
`;

const ITEM_EDITOR_STYLE = `
  .modifier-row {
    display: flex;
    align-items: center;
    gap: var(--space-sm, 8px);
    margin-top: var(--space-sm, 8px);
  }
  .modifier-row select {
    flex: 1;
    font: inherit;
    padding: var(--space-sm, 8px);
    border-radius: 6px;
    border: 1px solid var(--color-border, #333);
    background: var(--color-surface-alt, #262626);
    color: var(--color-text, #eee);
  }
  .modifier-row input[type="number"] {
    width: 70px;
    margin-top: 0;
  }
  .modifier-row .btn-remove {
    background: var(--color-danger, #c62828);
    color: #fff;
    padding: var(--space-sm, 8px);
  }
  .btn-add-modifier {
    margin-top: var(--space-md, 12px);
    background: var(--color-surface-alt, #262626);
    color: var(--color-text, #eee);
    width: 100%;
  }
`;

export interface ConfirmModalLabels {
  cancelKey?: string;
  confirmKey?: string;
}

class ConfirmModalElement extends BaseElement {
  private message = '';
  private onConfirm: (() => void) | null = null;
  private onCancel: (() => void) | null = null;
  private labels: ConfirmModalLabels = {};
  private open = false;

  request(message: string, onConfirm: () => void, onCancel?: () => void, labels?: ConfirmModalLabels): void {
    this.message = message;
    this.onConfirm = onConfirm;
    this.onCancel = onCancel ?? null;
    this.labels = labels ?? {};
    this.open = true;
    this.render();
  }

  private close(): void {
    this.open = false;
    this.onConfirm = null;
    this.onCancel = null;
    this.render();
  }

  protected render(): void {
    if (!this.open) {
      this.shadow.innerHTML = '';
      return;
    }
    this.shadow.innerHTML = `
      <style>${OVERLAY_STYLE}</style>
      <div class="overlay">
        <div class="box">
          <p>${this.message}</p>
          <div class="actions">
            <button class="btn-cancel" data-action="cancel">${t(this.labels.cancelKey ?? 'modal.cancel')}</button>
            <button class="btn-confirm" data-action="confirm">${t(this.labels.confirmKey ?? 'modal.confirm')}</button>
          </div>
        </div>
      </div>
    `;
    this.shadow.querySelector('[data-action="cancel"]')?.addEventListener('click', () => {
      const callback = this.onCancel;
      this.close();
      callback?.();
    });
    this.shadow.querySelector('[data-action="confirm"]')?.addEventListener('click', () => {
      const callback = this.onConfirm;
      this.close();
      callback?.();
    });
  }
}

class PromptModalElement extends BaseElement {
  private promptTitle = '';
  private value = '';
  private onConfirm: ((value: string) => void) | null = null;
  private open = false;

  request(title: string, initialValue: string, onConfirm: (value: string) => void): void {
    this.promptTitle = title;
    this.value = initialValue;
    this.onConfirm = onConfirm;
    this.open = true;
    this.render();
    const input = this.shadow.querySelector<HTMLInputElement>('input');
    input?.focus();
    input?.select();
  }

  private close(): void {
    this.open = false;
    this.onConfirm = null;
    this.render();
  }

  private submit(): void {
    const input = this.shadow.querySelector<HTMLInputElement>('input');
    const value = input?.value.trim() ?? '';
    const callback = this.onConfirm;
    this.close();
    if (value) callback?.(value);
  }

  protected render(): void {
    if (!this.open) {
      this.shadow.innerHTML = '';
      return;
    }
    this.shadow.innerHTML = `
      <style>${OVERLAY_STYLE}</style>
      <div class="overlay">
        <div class="box">
          <p>${this.promptTitle}</p>
          <input type="text" value="${this.value.replace(/"/g, '&quot;')}" maxlength="60">
          <div class="actions">
            <button class="btn-cancel" data-action="cancel">${t('modal.cancel')}</button>
            <button class="btn-ok" data-action="confirm">${t('modal.ok')}</button>
          </div>
        </div>
      </div>
    `;
    const input = this.shadow.querySelector<HTMLInputElement>('input');
    input?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') this.submit();
      if (event.key === 'Escape') this.close();
    });
    this.shadow.querySelector('[data-action="cancel"]')?.addEventListener('click', () => this.close());
    this.shadow.querySelector('[data-action="confirm"]')?.addEventListener('click', () => this.submit());
  }
}

export interface StatChoice {
  id: number;
  name: string;
}

class ItemEditorModalElement extends BaseElement {
  private itemName = '';
  private statChoices: StatChoice[] = [];
  private modifiers: StatModifier[] = [];
  private onConfirm: ((modifiers: StatModifier[]) => void) | null = null;
  private open = false;

  request(itemName: string, statChoices: StatChoice[], initialModifiers: StatModifier[], onConfirm: (modifiers: StatModifier[]) => void): void {
    this.itemName = itemName;
    this.statChoices = statChoices;
    this.modifiers = initialModifiers.map((m) => ({ ...m }));
    this.onConfirm = onConfirm;
    this.open = true;
    this.render();
  }

  private close(): void {
    this.open = false;
    this.onConfirm = null;
    this.render();
  }

  private submit(): void {
    const callback = this.onConfirm;
    const modifiers = this.modifiers.filter((m) => this.statChoices.some((s) => s.id === m.statId));
    this.close();
    callback?.(modifiers);
  }

  private addModifier(): void {
    const used = new Set(this.modifiers.map((m) => m.statId));
    const nextStat = this.statChoices.find((s) => !used.has(s.id)) ?? this.statChoices[0];
    if (!nextStat) return;
    this.modifiers = [...this.modifiers, { statId: nextStat.id, value: 1 }];
    this.render();
  }

  private removeModifier(index: number): void {
    this.modifiers = this.modifiers.filter((_, i) => i !== index);
    this.render();
  }

  private setModifierStat(index: number, statId: number): void {
    this.modifiers = this.modifiers.map((m, i) => (i === index ? { ...m, statId } : m));
  }

  private setModifierValue(index: number, value: number): void {
    this.modifiers = this.modifiers.map((m, i) => (i === index ? { ...m, value } : m));
  }

  protected render(): void {
    if (!this.open) {
      this.shadow.innerHTML = '';
      return;
    }
    this.shadow.innerHTML = `
      <style>${OVERLAY_STYLE}${ITEM_EDITOR_STYLE}</style>
      <div class="overlay">
        <div class="box">
          <p>${t('modal.itemEditorTitle', { name: this.itemName })}</p>
          ${this.modifiers
            .map(
              (modifier, index) => `
            <div class="modifier-row" data-index="${index}">
              <select data-action="stat">
                ${this.statChoices.map((choice) => `<option value="${choice.id}" ${choice.id === modifier.statId ? 'selected' : ''}>${choice.name}</option>`).join('')}
              </select>
              <input type="number" data-action="value" value="${modifier.value}">
              <button type="button" class="btn-remove" data-action="remove">✕</button>
            </div>
          `
            )
            .join('')}
          <button type="button" class="btn-add-modifier" data-action="add" ${this.modifiers.length >= this.statChoices.length ? 'disabled' : ''}>${t('modal.addModifier')}</button>
          <div class="actions">
            <button class="btn-cancel" data-action="cancel">${t('modal.cancel')}</button>
            <button class="btn-ok" data-action="confirm">${t('modal.ok')}</button>
          </div>
        </div>
      </div>
    `;

    this.shadow.querySelectorAll<HTMLElement>('[data-index]').forEach((row) => {
      const index = Number(row.getAttribute('data-index'));
      row.querySelector('[data-action="stat"]')?.addEventListener('change', (e) => this.setModifierStat(index, Number((e.target as HTMLSelectElement).value)));
      row.querySelector('[data-action="value"]')?.addEventListener('change', (e) => this.setModifierValue(index, Number((e.target as HTMLInputElement).value)));
      row.querySelector('[data-action="remove"]')?.addEventListener('click', () => this.removeModifier(index));
    });
    this.shadow.querySelector('[data-action="add"]')?.addEventListener('click', () => this.addModifier());
    this.shadow.querySelector('[data-action="cancel"]')?.addEventListener('click', () => this.close());
    this.shadow.querySelector('[data-action="confirm"]')?.addEventListener('click', () => this.submit());
  }
}

customElements.define('gt-confirm-modal', ConfirmModalElement);
customElements.define('gt-prompt-modal', PromptModalElement);
customElements.define('gt-item-editor-modal', ItemEditorModalElement);

let confirmSingleton: ConfirmModalElement | null = null;
let promptSingleton: PromptModalElement | null = null;
let itemEditorSingleton: ItemEditorModalElement | null = null;

function getConfirmElement(): ConfirmModalElement {
  if (!confirmSingleton) {
    confirmSingleton = document.createElement('gt-confirm-modal') as ConfirmModalElement;
    document.body.appendChild(confirmSingleton);
  }
  return confirmSingleton;
}

function getPromptElement(): PromptModalElement {
  if (!promptSingleton) {
    promptSingleton = document.createElement('gt-prompt-modal') as PromptModalElement;
    document.body.appendChild(promptSingleton);
  }
  return promptSingleton;
}

function getItemEditorElement(): ItemEditorModalElement {
  if (!itemEditorSingleton) {
    itemEditorSingleton = document.createElement('gt-item-editor-modal') as ItemEditorModalElement;
    document.body.appendChild(itemEditorSingleton);
  }
  return itemEditorSingleton;
}

export function showConfirm(message: string, onConfirm: () => void, onCancel?: () => void, labels?: ConfirmModalLabels): void {
  getConfirmElement().request(message, onConfirm, onCancel, labels);
}

export function showPrompt(title: string, initialValue: string, onConfirm: (value: string) => void): void {
  getPromptElement().request(title, initialValue, onConfirm);
}

export function showItemEditor(itemName: string, statChoices: StatChoice[], initialModifiers: StatModifier[], onConfirm: (modifiers: StatModifier[]) => void): void {
  getItemEditorElement().request(itemName, statChoices, initialModifiers, onConfirm);
}
