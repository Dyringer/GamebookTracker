import { BaseElement } from '../../core/base-element';
import { t } from '../../core/i18n';
import { rollRandomSet } from './dice';
import { runDiceSpinAnimation } from './spin-animation';

const DICE_SIDES = [4, 6, 8, 10, 12, 20];

export class DiceViewElement extends BaseElement {
  private rollInProgress = false;
  private diceCount = 1;
  private resultHtml = '';
  private cancelSpin: (() => void) | null = null;

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.cancelSpin?.();
    this.cancelSpin = null;
  }

  protected render(): void {
    const dicePrefix = t('panel.dicePrefix');

    this.shadow.innerHTML = `
      <style>
        :host { display: block; }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: var(--space-md, 12px);
        }
        .header > span:first-child { text-transform: uppercase; letter-spacing: 0.5px; font-size: var(--font-size-sm, 12px); color: #cbb3dd; }
        .dice-count-control { display: flex; align-items: center; gap: 6px; color: #cbb3dd; }
        .item-controls { display: flex; align-items: center; gap: 4px; }
        .item-btn {
          font: inherit;
          width: 28px;
          height: 28px;
          padding: 0;
          border-radius: 4px;
          border: none;
          background: #6a1b9a;
          color: #f5eefb;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          touch-action: manipulation;
        }
        .item-btn:active { opacity: 0.7; }
        .item-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .item-val { min-width: 24px; text-align: center; font-weight: bold; color: #cbb3dd; }
        .dice-buttons { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; }
        button.btn-dice {
          font: inherit;
          padding: 8px 2px;
          border-radius: 6px;
          border: none;
          background: #6a1b9a;
          color: #f5eefb;
          cursor: pointer;
          touch-action: manipulation;
        }
        button.btn-dice:active { opacity: 0.7; }
        .btn-dice:disabled { opacity: 0.5; cursor: not-allowed; }
        .dice-result {
          margin-top: var(--space-sm, 8px);
          padding: var(--space-xs, 4px) 0;
          border-top: 1px solid var(--color-border, #333);
          text-align: center;
          min-height: 1.3em;
          color: #cbb3dd;
        }
        .dice-total { font-weight: bold; color: #f5eefb; }
        @keyframes dice-pulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.06); opacity: 0.75; } }
        .dice-rolling { animation: dice-pulse 0.15s ease-in-out infinite; }
      </style>
      <div class="header">
        <span>${t('panel.diceLabel')}</span>
        <div class="dice-count-control">
          <span>${t('panel.diceCountLabel')}</span>
          <div class="item-controls">
            <button type="button" class="item-btn" id="diceCountDec" ${this.rollInProgress ? 'disabled' : ''}>-</button>
            <span class="item-val">${this.diceCount}</span>
            <button type="button" class="item-btn" id="diceCountInc" ${this.rollInProgress ? 'disabled' : ''}>+</button>
          </div>
        </div>
      </div>
      <div class="dice-buttons">
        ${DICE_SIDES.map((sides) => `<button class="btn-dice" data-sides="${sides}" ${this.rollInProgress ? 'disabled' : ''}>${dicePrefix}${sides}</button>`).join('')}
      </div>
      <div id="diceResult" class="dice-result ${this.rollInProgress ? 'dice-rolling' : ''}">${this.resultHtml || t('panel.diceChooseHint')}</div>
    `;

    this.shadow.querySelectorAll<HTMLButtonElement>('[data-sides]').forEach((btn) => {
      btn.addEventListener('click', () => this.rollDice(Number(btn.getAttribute('data-sides'))));
    });

    this.shadow.getElementById('diceCountDec')?.addEventListener('click', () => this.adjustDiceCount(-1));
    this.shadow.getElementById('diceCountInc')?.addEventListener('click', () => this.adjustDiceCount(1));
  }

  private adjustDiceCount(delta: number): void {
    this.diceCount = Math.min(10, Math.max(1, this.diceCount + delta));
    const valueEl = this.shadow.querySelector('.dice-count-control .item-val');
    if (valueEl) valueEl.textContent = String(this.diceCount);
  }

  private renderDiceRoll(sides: number, count: number, rolls: number[], total: number): void {
    const prefix = t('panel.dicePrefix');
    this.resultHtml =
      count === 1
        ? `🎲 ${prefix}${sides}: <span class="dice-total">${total}</span>`
        : `🎲 ${count}${prefix}${sides}: ${rolls.join(' + ')} = <span class="dice-total">${total}</span>`;
    const resultEl = this.shadow.getElementById('diceResult');
    if (resultEl) resultEl.innerHTML = this.resultHtml;
  }

  private setControlsDisabled(disabled: boolean): void {
    this.shadow.querySelectorAll<HTMLButtonElement>('.btn-dice').forEach((btn) => {
      btn.disabled = disabled;
    });
    const decBtn = this.shadow.getElementById('diceCountDec') as HTMLButtonElement | null;
    const incBtn = this.shadow.getElementById('diceCountInc') as HTMLButtonElement | null;
    if (decBtn) decBtn.disabled = disabled;
    if (incBtn) incBtn.disabled = disabled;
  }

  private rollDice(sides: number): void {
    if (this.rollInProgress) return;

    const count = this.diceCount;
    const finalRolls = rollRandomSet(sides, count);
    const finalTotal = finalRolls.reduce((sum, roll) => sum + roll, 0);

    this.rollInProgress = true;
    this.setControlsDisabled(true);
    this.shadow.getElementById('diceResult')?.classList.add('dice-rolling');

    this.cancelSpin = runDiceSpinAnimation({
      durationMs: 1000,
      tickIntervalMs: 70,
      onTick: () => {
        const spinRolls = rollRandomSet(sides, count);
        const spinTotal = spinRolls.reduce((sum, roll) => sum + roll, 0);
        this.renderDiceRoll(sides, count, spinRolls, spinTotal);
      },
      onSettle: () => {
        this.cancelSpin = null;
        this.renderDiceRoll(sides, count, finalRolls, finalTotal);
        this.shadow.getElementById('diceResult')?.classList.remove('dice-rolling');
        this.setControlsDisabled(false);
        this.rollInProgress = false;
      },
    });
  }
}

customElements.define('gt-dice-view', DiceViewElement);
