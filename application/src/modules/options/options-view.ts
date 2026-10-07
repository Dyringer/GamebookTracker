import { BaseElement } from '../../core/base-element';
import type { Unsubscribe } from '../../core/base-element';
import { t, currentLanguage, setLanguage } from '../../core/i18n';
import { getOptionGroups, onOptionsRegistryChange } from '../../core/options-registry';
import type { OptionDescriptor } from '../../core/options-registry';
import { optionsViewTrigger } from '../../core/ui-triggers';
import { layoutMode, uiSettings } from '../../core/store/ui-state';
import { uiLayoutMode } from '../../core/app-shell';
import { playerItems } from '../inventory/inventory-state';
import { playthroughs, activePlaythroughId } from '../../core/store/playthroughs-state';
import { totalParagraphs } from '../../core/store/game-meta-state';
import { showConfirm, showPrompt } from '../shared-ui/modal';
import { createPlaythrough, deletePlaythrough } from '../panel/playthrough-actions';

export class OptionsViewElement extends BaseElement {
  private open = false;
  private unregisterTrigger: Unsubscribe | null = null;

  constructor() {
    super();
    this.watch((onChange) => currentLanguage.subscribe(onChange));
    this.watch((onChange) => onOptionsRegistryChange(onChange));
    this.watch((onChange) => layoutMode.subscribe(onChange));
    this.watch((onChange) => uiLayoutMode.subscribe(onChange));
    this.watch((onChange) => uiSettings.subscribe(onChange));
    this.watch((onChange) => playerItems.subscribe(onChange));
    this.watch((onChange) => playthroughs.subscribe(onChange));
    this.watch((onChange) => activePlaythroughId.subscribe(onChange));
    this.watch((onChange) => totalParagraphs.subscribe(onChange));
  }

  connectedCallback(): void {
    this.unregisterTrigger = optionsViewTrigger.register(() => this.show());
    super.connectedCallback();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unregisterTrigger?.();
    this.unregisterTrigger = null;
  }

  show(): void {
    this.open = true;
    this.render();
  }

  close(): void {
    this.open = false;
    this.render();
  }

  protected render(): void {
    if (!this.open) {
      this.shadow.innerHTML = '';
      return;
    }

    const groups = getOptionGroups()
      .map((group) => ({ ...group, descriptors: group.descriptors.filter((d) => d.visibleWhen?.() ?? true) }))
      .filter((group) => group.descriptors.length > 0);
    const allDescriptors = groups.flatMap((g) => g.descriptors.flatMap((d) => (d.kind === 'toggle' && d.children ? [d, ...d.children] : [d])));

    this.shadow.innerHTML = `
      <style>
        .overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1800; }
        .box { background: var(--color-surface, #1e1e1e); color: var(--color-text, #eee); border-radius: 8px; padding: var(--space-lg, 16px); min-width: 300px; max-width: 90vw; max-height: 85vh; overflow-y: auto; box-shadow: 0 4px 16px rgba(0,0,0,0.5); }
        .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-md, 12px); }
        .close-btn { background: none; border: none; color: var(--color-text, #eee); font-size: var(--font-size-lg, 16px); cursor: pointer; }
        .option-row { display: flex; justify-content: space-between; align-items: center; gap: var(--space-md, 12px); padding: var(--space-sm, 8px) 0; }
        .option-row-hint { font-size: var(--font-size-sm, 12px); color: var(--color-text-muted, #999); margin-top: -4px; padding-bottom: var(--space-sm, 8px); }
        .group-title { font-size: var(--font-size-sm, 12px); font-weight: 600; text-transform: uppercase; color: var(--color-text-muted, #999); margin-bottom: var(--space-sm, 8px); }
        .option-children { padding-left: var(--space-lg, 16px); border-left: 1px solid var(--color-border, #333); margin-left: 4px; }
        select, input[type="range"] { font: inherit; }
        input[type="number"] { font: inherit; width: 80px; }
        select, input[type="number"] { padding: 4px; border-radius: 6px; border: 1px solid var(--color-border, #333); background: var(--color-surface-alt, #262626); color: var(--color-text, #eee); }
        hr { border: none; border-top: 1px solid var(--color-border, #333); margin: var(--space-md, 12px) 0; }
        .playthrough-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-sm, 8px); padding: 6px 0; }
        .playthrough-row.is-active span { color: var(--color-primary, #0288d1); font-weight: 600; }
        .playthrough-row .btn-remove { background: var(--color-danger, #c62828); color: #fff; padding: 4px 8px; border-radius: 6px; border: none; cursor: pointer; font: inherit; }
        .btn-add-playthrough { width: 100%; margin-top: var(--space-sm, 8px); background: var(--color-surface-alt, #262626); color: var(--color-text, #eee); border: none; border-radius: 6px; padding: var(--space-sm, 8px); font: inherit; cursor: pointer; }
      </style>
      <div class="overlay" data-action="backdrop">
        <div class="box">
          <div class="header">
            <span>${t('options.title')}</span>
            <button class="close-btn" data-action="close" aria-label="${t('options.close')}">✕</button>
          </div>

          <div class="option-row">
            <span>${t('options.languageTitle')}</span>
            <select id="languageSelect">
              <option value="pl" ${currentLanguage.get() === 'pl' ? 'selected' : ''}>Polski</option>
              <option value="en" ${currentLanguage.get() === 'en' ? 'selected' : ''}>English</option>
            </select>
          </div>

          ${groups.map((group) => `<hr><div class="group-title">${t(group.labelKey)}</div>${group.descriptors.map((d) => this.renderDescriptor(d)).join('')}`).join('')}

          <hr>
          <div class="group-title">${t('playthroughs.groupTitle')}</div>
          ${playthroughs
            .get()
            .map(
              (p) => `
            <div class="playthrough-row ${p.id === activePlaythroughId.get() ? 'is-active' : ''}">
              <span>${p.name || t('playthroughs.defaultFirstName')}</span>
              <button type="button" class="btn-remove" data-remove-playthrough="${p.id}" title="${t('playthroughs.deleteTitle')}">✕</button>
            </div>
          `
            )
            .join('')}
          <button type="button" class="btn-add-playthrough" data-action="new-playthrough">${t('playthroughs.newTitle')}</button>
        </div>
      </div>
    `;

    this.shadow.querySelector('[data-action="close"]')?.addEventListener('click', () => this.close());
    this.shadow.querySelector('[data-action="backdrop"]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.close();
    });
    this.shadow.getElementById('languageSelect')?.addEventListener('change', (e) => {
      void setLanguage((e.target as HTMLSelectElement).value as 'pl' | 'en');
    });
    this.shadow.querySelector('[data-action="new-playthrough"]')?.addEventListener('click', () => {
      showPrompt(t('playthroughs.newPromptTitle'), '', (name) => createPlaythrough(name));
    });
    this.shadow.querySelectorAll<HTMLElement>('[data-remove-playthrough]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-remove-playthrough')!;
        const playthrough = playthroughs.get().find((p) => p.id === id);
        showConfirm(t('playthroughs.confirmDelete', { name: playthrough?.name || t('playthroughs.defaultFirstName') }), () => deletePlaythrough(id));
      });
    });

    this.wireDescriptorEvents(allDescriptors);
  }

  private renderDescriptor(descriptor: OptionDescriptor): string {
    const hint = descriptor.hintKey ? `<div class="option-row-hint">${t(descriptor.hintKey)}</div>` : '';
    return `${this.renderControlRow(descriptor)}${hint}${this.renderChildren(descriptor)}`;
  }

  private renderChildren(descriptor: OptionDescriptor): string {
    if (descriptor.kind !== 'toggle' || !descriptor.children || !descriptor.get()) return '';
    const children = descriptor.children
      .filter((child) => child.visibleWhen?.() ?? true)
      .map((child) => this.renderDescriptor(child))
      .join('');
    return children ? `<div class="option-children">${children}</div>` : '';
  }

  private renderControlRow(descriptor: OptionDescriptor): string {
    if (descriptor.kind === 'toggle') {
      return `
        <label class="option-row">
          <span>${t(descriptor.labelKey)}</span>
          <input type="checkbox" data-option-key="${descriptor.key}" ${descriptor.get() ? 'checked' : ''}>
        </label>
      `;
    }

    if (descriptor.kind === 'select') {
      const choices = typeof descriptor.choices === 'function' ? descriptor.choices() : descriptor.choices;
      return `
        <label class="option-row">
          <span>${t(descriptor.labelKey)}</span>
          <select data-option-key="${descriptor.key}">
            ${choices.map((choice) => `<option value="${choice.value}" ${descriptor.get() === choice.value ? 'selected' : ''}>${t(choice.labelKey)}</option>`).join('')}
          </select>
        </label>
      `;
    }

    if (descriptor.kind === 'number') {
      return `
        <label class="option-row">
          <span>${t(descriptor.labelKey)}</span>
          <input type="number" data-option-key="${descriptor.key}" min="${descriptor.min}" step="1" inputmode="numeric" value="${descriptor.get() ?? ''}">
        </label>
      `;
    }

    return `
      <div class="option-row">
        <span>${t(descriptor.labelKey)}</span>
        <input type="range" data-option-key="${descriptor.key}" min="${descriptor.min}" max="${descriptor.max}" step="${descriptor.step}" value="${descriptor.get()}">
      </div>
    `;
  }

  private wireDescriptorEvents(descriptors: OptionDescriptor[]): void {
    for (const descriptor of descriptors) {
      const el = this.shadow.querySelector(`[data-option-key="${descriptor.key}"]`);
      if (!el) continue;

      if (descriptor.kind === 'toggle') {
        el.addEventListener('change', (e) => descriptor.set((e.target as HTMLInputElement).checked));
      } else if (descriptor.kind === 'select') {
        el.addEventListener('change', (e) => descriptor.set((e.target as HTMLSelectElement).value));
      } else if (descriptor.kind === 'number') {
        el.addEventListener('change', (e) => {
          const input = e.target as HTMLInputElement;
          const raw = input.value.trim();
          descriptor.set(raw === '' ? null : Number(raw));
          input.value = String(descriptor.get() ?? '');
        });
      } else {
        el.addEventListener('input', (e) => descriptor.set(Number((e.target as HTMLInputElement).value)));
      }
    }
  }
}

customElements.define('gt-options-view', OptionsViewElement);
