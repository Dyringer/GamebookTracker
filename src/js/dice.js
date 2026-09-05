let diceRollInProgress = false;

function renderDiceRoll(sides, count, rolls, total) {
    const resultEl = document.getElementById('diceResult');
    const prefix = t('panel.dicePrefix');
    if (count === 1) {
        resultEl.innerHTML = `🎲 ${prefix}${sides}: <span class="dice-total">${total}</span>`;
    } else {
        resultEl.innerHTML = `🎲 ${count}${prefix}${sides}: ${rolls.join(' + ')} = <span class="dice-total">${total}</span>`;
    }
}

function rollRandomSet(sides, count) {
    const rolls = [];
    for (let i = 0; i < count; i++) {
        rolls.push(Math.floor(Math.random() * sides) + 1);
    }
    return rolls;
}

// Shared "spin then settle" animation used by both the dice roller and combat attacks:
// repeatedly calls onTick with a random intermediate value, then calls onSettle once
// durationMs has elapsed. Used by rollDice (dice.js) and combatAttack (combat.js).
function runDiceSpinAnimation({ durationMs, tickIntervalMs, onTick, onSettle }) {
    const startTime = Date.now();

    const intervalId = setInterval(() => {
        if (Date.now() - startTime >= durationMs) {
            clearInterval(intervalId);
            onSettle();
            return;
        }
        onTick();
    }, tickIntervalMs);
}

function setDiceControlsDisabled(disabled) {
    document.querySelectorAll('.btn-dice').forEach(btn => { btn.disabled = disabled; });
    document.getElementById('diceCount').disabled = disabled;
}

function rollDice(sides) {
    if (diceRollInProgress) return;

    const countInput = document.getElementById('diceCount');
    let count = parseInt(countInput.value);
    if (isNaN(count) || count < 1) count = 1;
    if (count > 10) count = 10;
    countInput.value = count;

    const finalRolls = rollRandomSet(sides, count);
    const finalTotal = finalRolls.reduce((sum, roll) => sum + roll, 0);

    diceRollInProgress = true;
    setDiceControlsDisabled(true);
    document.getElementById('diceResult').classList.add('dice-rolling');

    runDiceSpinAnimation({
        durationMs: 1000,
        tickIntervalMs: 70,
        onTick: () => {
            const spinRolls = rollRandomSet(sides, count);
            const spinTotal = spinRolls.reduce((sum, roll) => sum + roll, 0);
            renderDiceRoll(sides, count, spinRolls, spinTotal);
        },
        onSettle: () => {
            renderDiceRoll(sides, count, finalRolls, finalTotal);
            document.getElementById('diceResult').classList.remove('dice-rolling');
            setDiceControlsDisabled(false);
            diceRollInProgress = false;
        }
    });
}
