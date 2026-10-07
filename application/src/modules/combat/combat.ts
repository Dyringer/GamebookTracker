export interface CombatSetupValues {
  Rounds: number;
  EnemyHp: number;
  EnemyDamage: number;
  PlayerHp: number;
  Armor: number;
}

export interface CombatState {
  totalRounds: number;
  round: number;
  enemyHp: number;
  enemyDamage: number;
  playerHp: number;
  armorBonus: number;
}

export function createCombatState(setup: CombatSetupValues): CombatState {
  return {
    totalRounds: setup.Rounds,
    round: 1,
    enemyHp: setup.EnemyHp,
    enemyDamage: setup.EnemyDamage,
    playerHp: setup.PlayerHp,
    armorBonus: setup.Armor,
  };
}

export interface CombatResultValues {
  PlayerHp: number;
}

export function extractCombatResult(state: CombatState): CombatResultValues {
  return { PlayerHp: state.playerHp };
}

export function isCombatFinished(state: CombatState): boolean {
  return state.enemyHp <= 0 || state.playerHp <= 0 || state.round > state.totalRounds;
}

export interface CombatAttackResult {
  state: CombatState;
  roll: number;
  success: boolean;
  damageDealt: number;
}

export function resolveCombatAttack(state: CombatState, threshold: number, damage: number, die1: number, die2: number, rollModifier = 0): CombatAttackResult {
  const roll = die1 + die2 + rollModifier;
  const success = roll >= threshold;

  let nextState: CombatState;
  let damageDealt: number;

  if (success) {
    damageDealt = damage;
    nextState = { ...state, enemyHp: Math.max(0, state.enemyHp - damage) };
  } else {
    damageDealt = Math.max(0, state.enemyDamage - state.armorBonus);
    nextState = { ...state, playerHp: Math.max(0, state.playerHp - damageDealt) };
  }

  const fightOver = nextState.enemyHp <= 0 || nextState.playerHp <= 0;
  if (!fightOver) nextState = { ...nextState, round: nextState.round + 1 };

  return { state: nextState, roll, success, damageDealt };
}
