import type { SelectOptionDescriptor } from '../../core/options-registry';
import type { CombatStatBindings } from '../../core/types';
import { selectResolvedStats } from '../inventory/inventory';
import { combatStatBindings, setCombatStatBinding } from './combat-state';

const NONE = '';

function statChoices(): Array<{ value: string; labelKey: string }> {
  return [{ value: NONE, labelKey: 'options.combatStatNone' }, ...selectResolvedStats().map((stat) => ({ value: String(stat.id), labelKey: stat.name }))];
}

function bindingDescriptor(key: keyof CombatStatBindings, order: number, labelKey: string): SelectOptionDescriptor {
  return {
    key: `combat.${key}`,
    kind: 'select',
    labelKey,
    order,
    choices: statChoices,
    get: () => {
      const statId = combatStatBindings.get()[key];
      return statId != null ? String(statId) : NONE;
    },
    set: (value) => setCombatStatBinding(key, value === NONE ? undefined : Number(value)),
  };
}

export function combatOptionDescriptors(): SelectOptionDescriptor[] {
  return [
    bindingDescriptor('hpStatId', 1, 'options.combatHpStat'),
    bindingDescriptor('armorStatId', 2, 'options.combatArmorStat'),
    bindingDescriptor('rollModifierStatId', 3, 'options.combatRollModifierStat'),
  ];
}
