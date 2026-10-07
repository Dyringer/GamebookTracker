import { Signal } from '../../core/store/signal';
import type { CombatStatBindings } from '../../core/types';
import { selectedNodeId } from '../../core/store/graph-state';
import { playerItems } from '../inventory/inventory-state';
import { setPlayerItems, selectResolvedStats } from '../inventory/inventory';
import type { CombatResultValues, CombatSetupValues } from './combat';

export function createDefaultCombatStatBindings(): CombatStatBindings {
  return {};
}

export const combatStatBindings = new Signal<CombatStatBindings>(createDefaultCombatStatBindings());

export function setCombatStatBinding<K extends keyof CombatStatBindings>(key: K, statId: CombatStatBindings[K]): void {
  combatStatBindings.update((current) => ({ ...current, [key]: statId }));
}

const SETUP_FIELD_ROLE: Partial<Record<keyof CombatSetupValues, keyof CombatStatBindings>> = {
  PlayerHp: 'hpStatId',
  Armor: 'armorStatId',
};

export function resolveSetupDefaults(): Partial<CombatSetupValues> {
  const bindings = combatStatBindings.get();
  const stats = selectResolvedStats();
  const defaults: Partial<CombatSetupValues> = {};
  for (const [field, role] of Object.entries(SETUP_FIELD_ROLE) as Array<[keyof CombatSetupValues, keyof CombatStatBindings]>) {
    const statId = bindings[role];
    if (statId == null) continue;
    const stat = stats.find((s) => s.id === statId);
    if (stat) defaults[field] = stat.total;
  }
  return defaults;
}

export function resolveRollModifier(): number {
  const statId = combatStatBindings.get().rollModifierStatId;
  if (statId == null) return 0;
  return selectResolvedStats().find((s) => s.id === statId)?.total ?? 0;
}

const RESULT_FIELD_ROLE: Partial<Record<keyof CombatResultValues, keyof CombatStatBindings>> = {
  PlayerHp: 'hpStatId',
};

export function boundCombatResultFields(result: CombatResultValues): Array<keyof CombatResultValues> {
  const bindings = combatStatBindings.get();
  return (Object.keys(result) as Array<keyof CombatResultValues>).filter((field) => {
    const role = RESULT_FIELD_ROLE[field];
    return role != null && bindings[role] != null;
  });
}

export function applyCombatResult(result: CombatResultValues): void {
  const bindings = combatStatBindings.get();
  const nodeId = selectedNodeId.get();
  const fields = boundCombatResultFields(result);
  if (fields.length === 0) return;

  const items = playerItems.get().map((item) => {
    const matchingField = fields.find((field) => bindings[RESULT_FIELD_ROLE[field]!] === item.id);
    return matchingField ? { ...item, value: result[matchingField] } : item;
  });
  setPlayerItems(nodeId, items);
}
