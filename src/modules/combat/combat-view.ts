import { BaseElement } from '../../core/base-element';
import { t } from '../../core/i18n';
import { rollRandomSet } from '../dice/dice';
import { runDiceSpinAnimation } from '../dice/spin-animation';
import { showConfirm } from '../shared-ui/modal';
import { playerItems } from '../inventory/inventory-state';
import { createCombatState, resolveCombatAttack, isCombatFinished, extractCombatResult } from './combat';
import type { CombatSetupValues, CombatState } from './combat';
import { combatStatBindings, resolveSetupDefaults, resolveRollModifier, boundCombatResultFields, applyCombatResult } from './combat-state';

const COMBAT_SETUP_LIMITS: Record<keyof CombatSetupValues, { min: number; max: number }> = {
  Rounds: { min: 1, max: 99 },
  EnemyHp: { min: 1, max: 99 },
  EnemyDamage: { min: 0, max: 99 },
  PlayerHp: { min: 1, max: 99 },
  Armor: { min: 0, max: 99 },
};

const COMBAT_ICON_MAX = 20;

export class CombatViewElement extends BaseElement {
  private setupValues: CombatSetupValues = { Rounds: 5, EnemyHp: 10, EnemyDamage: 3, PlayerHp: 10, Armor: 0 };
  private combatState: CombatState | null = null;
  private rollInProgress = false;
  private logEntries: string[] = [];
  private rollResultHtml = '';
  private cancelSpin: (() => void) | null = null;

  constructor() {
    super();
    this.watch((onChange) =>
      playerItems.subscribe(() => {
        this.syncSetupFromStats();
        onChange();
      }),
    );
    this.watch((onChange) =>
      combatStatBindings.subscribe(() => {
        this.syncSetupFromStats();
        onChange();
      }),
    );
    this.syncSetupFromStats();
  }

  private syncSetupFromStats(): void {
    if (this.combatState) return;
    this.setupValues = { ...this.setupValues, ...resolveSetupDefaults() };
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.cancelSpin?.();
    this.cancelSpin = null;
  }

  protected render(): void {
    this.shadow.innerHTML = `
      <style>
        :host { display: block; }
        .header { margin-bottom: var(--space-md, 12px); text-transform: uppercase; letter-spacing: 0.5px; font-size: var(--font-size-sm, 12px); color: #e0a8a3; }
        button {
          font: inherit;
          border-radius: 6px;
          border: none;
          cursor: pointer;
          color: #fff;
          touch-action: manipulation;
        }
        button:active { opacity: 0.7; }
        .combat-input-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: var(--space-md, 12px);
          padding: var(--space-xs, 4px) 0;
          border-bottom: 1px solid var(--color-border, #333);
          color: #e0a8a3;
        }
        .item-controls { display: flex; align-items: center; gap: 4px; }
        .item-btn { width: 28px; height: 28px; padding: 0; border-radius: 4px; background: #b71c1c; color: #fdecea; display: flex; align-items: center; justify-content: center; }
        .item-val { min-width: 24px; text-align: center; font-weight: bold; color: #e0a8a3; }
        .btn-combat-start { width: 100%; margin-top: var(--space-sm, 8px); padding: 10px; background: #b71c1c; color: #fdecea; }
        .btn-combat-reset { width: 100%; margin-top: var(--space-sm, 8px); padding: 10px; background: var(--color-surface-alt, #262626); }
        .combat-status-row {
          display: flex;
          justify-content: space-between;
          padding: var(--space-xs, 4px) 0;
          border-bottom: 1px solid var(--color-border, #333);
          margin-bottom: var(--space-sm, 8px);
        }
        .combat-status-item { display: flex; flex-direction: column; align-items: center; gap: 2px; color: #e0a8a3; flex: 1; }
        .combat-status-item strong { color: #fdecea; }
        .combat-attack-buttons { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px; margin-bottom: var(--space-sm, 8px); }
        .btn-combat-attack { background: #b71c1c; color: #fdecea; padding: 8px 4px; }
        .btn-combat-attack:disabled { opacity: 0.5; cursor: not-allowed; }
        .dice-result { padding: var(--space-xs, 4px) 0; border-bottom: 1px solid var(--color-border, #333); text-align: center; min-height: 1.3em; color: #e0a8a3; }
        .dice-total { font-weight: bold; color: #fdecea; }
        .dice-rolling { opacity: 0.7; }
        .combat-outcome { text-align: center; font-weight: bold; min-height: 1.3em; margin-top: var(--space-sm, 8px); }
        .combat-outcome-win { color: #66bb6a; }
        .combat-outcome-lose { color: var(--color-danger, #c62828); }
        .combat-log { margin-top: var(--space-sm, 8px); max-height: 120px; overflow-y: auto; display: flex; flex-direction: column-reverse; gap: 4px; }
        .combat-log-entry { color: #e0a8a3; border-bottom: 1px solid var(--color-border, #333); padding: var(--space-xs, 4px) 0; }
      </style>
      <div class="header"><span>${t('panel.combatLabel')}</span></div>
      ${this.combatState ? this.renderFight() : this.renderSetup()}
    `;

    if (this.combatState) {
      this.wireFightEvents();
    } else {
      this.wireSetupEvents();
    }
  }

  private renderSetup(): string {
    const rows: Array<{ field: keyof CombatSetupValues; labelKey: string }> = [
      { field: 'Rounds', labelKey: 'panel.combatRoundsLabel' },
      { field: 'EnemyHp', labelKey: 'panel.combatEnemyHpLabel' },
      { field: 'EnemyDamage', labelKey: 'panel.combatEnemyDamageLabel' },
      { field: 'PlayerHp', labelKey: 'panel.combatPlayerHpLabel' },
      { field: 'Armor', labelKey: 'panel.combatArmorLabel' },
    ];

    return `
      <div id="combatSetup">
        ${rows
          .map(
            (row) => `
          <div class="combat-input-row">
            <span>${t(row.labelKey)}</span>
            <div class="item-controls">
              <button type="button" class="item-btn" data-field="${row.field}" data-delta="-1">-</button>
              <span class="item-val" data-value-for="${row.field}">${this.setupValues[row.field]}</span>
              <button type="button" class="item-btn" data-field="${row.field}" data-delta="1">+</button>
            </div>
          </div>`
          )
          .join('')}
        <button type="button" class="btn-combat-start" data-action="start">${t('panel.combatStart')}</button>
      </div>
    `;
  }

  private renderFight(): string {
    const state = this.combatState!;
    const finished = isCombatFinished(state);
    const displayedRound = Math.min(state.round, state.totalRounds);

    let outcomeText = '';
    let outcomeClass = 'combat-outcome';
    if (state.enemyHp <= 0) {
      outcomeText = t('combat.outcomeWin');
      outcomeClass += ' combat-outcome-win';
    } else if (state.playerHp <= 0) {
      outcomeText = t('combat.outcomeLose');
      outcomeClass += ' combat-outcome-lose';
    } else if (state.round > state.totalRounds) {
      outcomeText = t('combat.outcomeOutOfRounds');
      outcomeClass += ' combat-outcome-lose';
    }

    const controlsDisabled = finished || this.rollInProgress;

    return `
      <div id="combatFight">
        <div class="combat-status-row">
          <div class="combat-status-item"><span>${t('panel.combatRoundStatus')}</span> <strong>${displayedRound}/${state.totalRounds}</strong></div>
          <div class="combat-status-item"><span>${t('panel.combatEnemyHpStatus')}</span> <strong>${state.enemyHp}</strong> <span>${'💀'.repeat(Math.max(0, Math.min(state.enemyHp, COMBAT_ICON_MAX)))}</span></div>
          <div class="combat-status-item"><span>${t('panel.combatPlayerHpStatus')}</span> <strong>${state.playerHp}</strong> <span>${'❤️'.repeat(Math.max(0, Math.min(state.playerHp, COMBAT_ICON_MAX)))}</span></div>
        </div>
        <div class="combat-attack-buttons">
          <button class="btn-combat-attack" data-action="attack" data-threshold="7" data-damage="1" ${controlsDisabled ? 'disabled' : ''}>${t('panel.combatAttack7')}</button>
          <button class="btn-combat-attack" data-action="attack" data-threshold="9" data-damage="3" ${controlsDisabled ? 'disabled' : ''}>${t('panel.combatAttack9')}</button>
          <button class="btn-combat-attack" data-action="attack" data-threshold="11" data-damage="5" ${controlsDisabled ? 'disabled' : ''}>${t('panel.combatAttack11')}</button>
        </div>
        <div id="combatRollResult" class="dice-result ${this.rollInProgress ? 'dice-rolling' : ''}">${this.rollResultHtml}</div>
        <div class="${outcomeClass}">${outcomeText}</div>
        <div class="combat-log">${this.logEntries.map((entry) => `<div class="combat-log-entry">${entry}</div>`).join('')}</div>
        <button type="button" class="btn-combat-reset" data-action="reset">${t('panel.combatReset')}</button>
      </div>
    `;
  }

  private wireSetupEvents(): void {
    this.shadow.querySelectorAll<HTMLButtonElement>('[data-field]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const field = btn.getAttribute('data-field') as keyof CombatSetupValues;
        const delta = Number(btn.getAttribute('data-delta'));
        this.adjustSetupValue(field, delta);
      });
    });
    this.shadow.querySelector('[data-action="start"]')?.addEventListener('click', () => this.startCombat());
  }

  private wireFightEvents(): void {
    this.shadow.querySelectorAll<HTMLButtonElement>('[data-action="attack"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const threshold = Number(btn.getAttribute('data-threshold'));
        const damage = Number(btn.getAttribute('data-damage'));
        this.attack(threshold, damage);
      });
    });
    this.shadow.querySelector('[data-action="reset"]')?.addEventListener('click', () => this.resetCombat());
  }

  private adjustSetupValue(field: keyof CombatSetupValues, delta: number): void {
    const limits = COMBAT_SETUP_LIMITS[field];
    const next = Math.min(limits.max, Math.max(limits.min, this.setupValues[field] + delta));
    this.setupValues[field] = next;
    const valueEl = this.shadow.querySelector(`[data-value-for="${field}"]`);
    if (valueEl) valueEl.textContent = String(next);
  }

  private log(message: string): void {
    this.logEntries.unshift(message);
  }

  private startCombat(): void {
    this.combatState = createCombatState(this.setupValues);
    this.logEntries = [];
    this.log(t('combat.logStart', { rounds: this.setupValues.Rounds, hp: this.setupValues.EnemyHp, damage: this.setupValues.EnemyDamage }));
    this.render();
  }

  private resetCombat(): void {
    const state = this.combatState;
    if (!state) return;

    if (!isCombatFinished(state)) {
      showConfirm(t('confirm.resetCombat'), () => this.closeCombat());
      return;
    }

    const result = extractCombatResult(state);
    if (boundCombatResultFields(result).length === 0) {
      this.closeCombat();
      return;
    }

    showConfirm(t('confirm.syncCombatResult'), () => applyCombatResult(result), () => this.closeCombat(), { cancelKey: 'modal.no', confirmKey: 'modal.yes' });
  }

  private closeCombat(): void {
    this.combatState = null;
    this.syncSetupFromStats();
    this.render();
  }

  private attack(threshold: number, damage: number): void {
    if (this.rollInProgress || !this.combatState) return;
    if (isCombatFinished(this.combatState)) return;

    this.rollInProgress = true;
    this.render();

    this.cancelSpin = runDiceSpinAnimation({
      durationMs: 700,
      tickIntervalMs: 70,
      onTick: () => {
        const spinRoll = rollRandomSet(6, 2).reduce((sum, roll) => sum + roll, 0);
        this.rollResultHtml = `🎲 <span class="dice-total">${spinRoll}</span>`;
        const resultEl = this.shadow.getElementById('combatRollResult');
        if (resultEl) resultEl.innerHTML = this.rollResultHtml;
      },
      onSettle: () => {
        this.cancelSpin = null;
        this.finishAttack(threshold, damage);
      },
    });
  }

  private finishAttack(threshold: number, damage: number): void {
    const [die1, die2] = rollRandomSet(6, 2) as [number, number];
    const rollModifier = resolveRollModifier();
    const result = resolveCombatAttack(this.combatState!, threshold, damage, die1, die2, rollModifier);

    const modifierSuffix = rollModifier !== 0 ? ` ${rollModifier > 0 ? '+' : ''}${rollModifier}` : '';
    this.rollResultHtml = `🎲 ${die1} + ${die2}${modifierSuffix} = <span class="dice-total">${result.roll}</span>`;

    if (result.success) {
      this.log(t('combat.logHit', { roll: result.roll, threshold, damage: result.damageDealt }));
    } else {
      this.log(t('combat.logMiss', { roll: result.roll, threshold, damage: result.damageDealt }));
    }

    this.combatState = result.state;
    this.rollInProgress = false;
    this.render();
  }
}

customElements.define('gt-combat-view', CombatViewElement);
