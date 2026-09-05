let combatState = null;
let combatRollInProgress = false;

const COMBAT_SETUP_LIMITS = {
    Rounds: { min: 1, max: 99 },
    EnemyHp: { min: 1, max: 99 },
    EnemyDamage: { min: 0, max: 99 },
    PlayerHp: { min: 1, max: 99 },
    Armor: { min: 0, max: 99 }
};

let combatSetupValues = { Rounds: 5, EnemyHp: 10, EnemyDamage: 3, PlayerHp: 10, Armor: 0 };

function adjustCombatSetupValue(field, delta) {
    const limits = COMBAT_SETUP_LIMITS[field];
    const next = Math.min(limits.max, Math.max(limits.min, combatSetupValues[field] + delta));
    combatSetupValues[field] = next;
    document.getElementById(`combatInput${field}Val`).textContent = next;
}

function combatLog(message) {
    const list = document.getElementById('combatLog');
    if (!list) return;
    const entry = document.createElement('div');
    entry.className = 'combat-log-entry';
    entry.textContent = message;
    list.prepend(entry);
}

function renderCombatState() {
    const setupEl = document.getElementById('combatSetup');
    const fightEl = document.getElementById('combatFight');
    if (!combatState) {
        setupEl.style.display = '';
        fightEl.style.display = 'none';
        return;
    }
    setupEl.style.display = 'none';
    fightEl.style.display = '';

    const finished = combatState.enemyHp <= 0 || combatState.playerHp <= 0 || combatState.round > combatState.totalRounds;
    const displayedRound = Math.min(combatState.round, combatState.totalRounds);

    document.getElementById('combatEnemyHpValue').textContent = combatState.enemyHp;
    document.getElementById('combatRoundValue').textContent = `${displayedRound}/${combatState.totalRounds}`;
    document.getElementById('combatPlayerHpValue').textContent = combatState.playerHp;
    renderCombatIcons('combatEnemyHpIcons', '💀', combatState.enemyHp);
    renderCombatIcons('combatPlayerHpIcons', '❤️', combatState.playerHp);

    setCombatControlsDisabled(finished || combatRollInProgress);

    const outcomeEl = document.getElementById('combatOutcome');
    if (combatState.enemyHp <= 0) {
        outcomeEl.textContent = t('combat.outcomeWin');
        outcomeEl.className = 'combat-outcome combat-outcome-win';
    } else if (combatState.playerHp <= 0) {
        outcomeEl.textContent = t('combat.outcomeLose');
        outcomeEl.className = 'combat-outcome combat-outcome-lose';
    } else if (combatState.round > combatState.totalRounds) {
        outcomeEl.textContent = t('combat.outcomeOutOfRounds');
        outcomeEl.className = 'combat-outcome combat-outcome-lose';
    } else {
        outcomeEl.textContent = '';
        outcomeEl.className = 'combat-outcome';
    }
}

const COMBAT_ICON_MAX = 20;

function renderCombatIcons(elId, icon, count) {
    const el = document.getElementById(elId);
    el.textContent = icon.repeat(Math.max(0, Math.min(count, COMBAT_ICON_MAX)));
}

function setCombatControlsDisabled(disabled) {
    document.querySelectorAll('.btn-combat-attack').forEach(btn => { btn.disabled = disabled; });
}

function startCombat() {
    const { Rounds, EnemyHp, EnemyDamage, PlayerHp, Armor } = combatSetupValues;

    combatState = {
        totalRounds: Rounds,
        round: 1,
        enemyHp: EnemyHp,
        enemyDamage: EnemyDamage,
        playerHp: PlayerHp,
        armorBonus: Armor
    };

    document.getElementById('combatLog').innerHTML = '';
    combatLog(t('combat.logStart', { rounds: Rounds, hp: EnemyHp, damage: EnemyDamage }));
    renderCombatState();
}

function resetCombat() {
    showConfirm(t('confirm.resetCombat'), () => {
        combatState = null;
        renderCombatState();
    });
}

function combatAttack(threshold, damage) {
    if (combatRollInProgress || !combatState) return;
    if (combatState.enemyHp <= 0 || combatState.playerHp <= 0 || combatState.round > combatState.totalRounds) return;

    combatRollInProgress = true;
    setCombatControlsDisabled(true);
    const resultEl = document.getElementById('combatRollResult');
    resultEl.classList.add('dice-rolling');

    runDiceSpinAnimation({
        durationMs: 700,
        tickIntervalMs: 70,
        onTick: () => {
            const spinRoll = rollRandomSet(6, 2).reduce((sum, roll) => sum + roll, 0);
            resultEl.innerHTML = `🎲 <span class="dice-total">${spinRoll}</span>`;
        },
        onSettle: () => {
            resultEl.classList.remove('dice-rolling');
            finishCombatAttack(threshold, damage, resultEl);
        }
    });
}

function finishCombatAttack(threshold, damage, resultEl) {
    const die1 = Math.floor(Math.random() * 6) + 1;
    const die2 = Math.floor(Math.random() * 6) + 1;
    const roll = die1 + die2;
    const success = roll >= threshold;

    resultEl.innerHTML = `🎲 ${die1} + ${die2} = <span class="dice-total">${roll}</span>`;

    if (success) {
        combatState.enemyHp = Math.max(0, combatState.enemyHp - damage);
        combatLog(t('combat.logHit', { roll, threshold, damage }));
    } else {
        const damageTaken = Math.max(0, combatState.enemyDamage - combatState.armorBonus);
        combatState.playerHp = Math.max(0, combatState.playerHp - damageTaken);
        combatLog(t('combat.logMiss', { roll, threshold, damage: damageTaken }));
    }

    combatRollInProgress = false;

    const fightOver = combatState.enemyHp <= 0 || combatState.playerHp <= 0;
    if (!fightOver) combatState.round++;

    renderCombatState();
}
