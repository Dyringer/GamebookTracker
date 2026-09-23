import { BaseElement } from '../../core/base-element';
import { uiSettings } from '../../core/store/ui-state';
import '../inventory/inventory-view';
import '../inventory/copy-from-view';
import '../inventory/findings-view';
import '../dice/dice-view';
import '../combat/combat-view';
import './panel-content';

export class PanelLayoutElement extends BaseElement {
  private built = false;

  constructor() {
    super();
    this.watch((onChange) => uiSettings.subscribe(onChange));
  }

  protected render(): void {
    if (this.built) {
      this.updateSectionVisibility();
      return;
    }
    this.built = true;

    this.shadow.innerHTML = `
      <style>
        :host {
          display: flex;
          flex-direction: column;
          gap: 10px;
          height: 100%;
          overflow-y: auto;
          box-sizing: border-box;
          padding: 12px 16px;
        }
        .section {
          padding: 10px;
          border-radius: 8px;
          border: 1px solid;
        }
        .section[data-section="copyFrom"] {
          background: #241c0d;
          border-color: #5a4a1f;
          --section-accent-color: #c9922e;
          --section-text-color: #e3c98f;
        }
        .section[data-section="findings"] {
          background: #0e2417;
          border-color: #24573a;
          --section-accent-color: #2e7d5f;
          --section-text-color: #8fbf9f;
        }
        .section[data-section="stats"] {
          background: #10262e;
          border-color: #2c5a60;
          --section-accent-color: #29b6f6;
          --section-text-color: #a9e3fb;
        }
        .section[data-section="inventory"] {
          background: #0a1420;
          border-color: #1c3244;
          --section-accent-color: #01579b;
          --section-text-color: #7fa8c2;
        }
        .section[data-section="dice"] { background: #241830; border-color: #4a3560; }
        .section[data-section="combat"] { background: #2e1512; border-color: #6b2c24; }
        gt-panel-content { display: flex; flex-direction: column; }
      </style>
      <gt-panel-content></gt-panel-content>
      <div class="section" data-section="copyFrom">
        <gt-copy-from-view></gt-copy-from-view>
      </div>
      <div class="section" data-section="findings">
        <gt-findings-view></gt-findings-view>
      </div>
      <div class="section" data-section="stats">
        <gt-inventory-view section="stat"></gt-inventory-view>
      </div>
      <div class="section" data-section="inventory">
        <gt-inventory-view section="item"></gt-inventory-view>
      </div>
      <div class="section" data-section="dice">
        <gt-dice-view></gt-dice-view>
      </div>
      <div class="section" data-section="combat">
        <gt-combat-view></gt-combat-view>
      </div>
    `;

    this.updateSectionVisibility();
  }

  private updateSectionVisibility(): void {
    const settings = uiSettings.get();
    this.setSectionDisplay('copyFrom', settings.showCopyFrom);
    this.setSectionDisplay('findings', settings.showFindings);
    this.setSectionDisplay('stats', settings.showStats);
    this.setSectionDisplay('inventory', settings.showInventory);
    this.setSectionDisplay('dice', settings.showDice);
    this.setSectionDisplay('combat', settings.combatEnabled);
  }

  private setSectionDisplay(section: string, visible: boolean): void {
    const el = this.shadow.querySelector<HTMLElement>(`[data-section="${section}"]`);
    if (el) el.style.display = visible ? '' : 'none';
  }
}

customElements.define('gt-panel-layout', PanelLayoutElement);
