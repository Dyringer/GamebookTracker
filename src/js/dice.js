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

    const animationDurationMs = 1000;
    const tickIntervalMs = 70;
    const startTime = Date.now();

    const intervalId = setInterval(() => {
        if (Date.now() - startTime >= animationDurationMs) {
            clearInterval(intervalId);
            renderDiceRoll(sides, count, finalRolls, finalTotal);
            document.getElementById('diceResult').classList.remove('dice-rolling');
            setDiceControlsDisabled(false);
            diceRollInProgress = false;
            return;
        }

        const spinRolls = rollRandomSet(sides, count);
        const spinTotal = spinRolls.reduce((sum, roll) => sum + roll, 0);
        renderDiceRoll(sides, count, spinRolls, spinTotal);
    }, tickIntervalMs);
}
