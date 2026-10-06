import { registerOptions } from '../../core/options-registry';
import { uiSettings, setUiSetting } from '../../core/store/ui-state';
import { combatOptionDescriptors } from '../combat/combat-options';

export function registerPanelOptions(): void {
  registerOptions('panel', 'options.categoryPanel', 2, [
    {
      key: 'showNote',
      kind: 'toggle',
      labelKey: 'options.showNote',
      order: 0,
      get: () => uiSettings.get().showNote,
      set: (value) => setUiSetting('showNote', value),
    },
    {
      key: 'showStats',
      kind: 'toggle',
      labelKey: 'options.showStats',
      order: 1,
      get: () => uiSettings.get().showStats,
      set: (value) => setUiSetting('showStats', value),
    },
    {
      key: 'showInventory',
      kind: 'toggle',
      labelKey: 'options.showInventory',
      order: 2,
      get: () => uiSettings.get().showInventory,
      set: (value) => setUiSetting('showInventory', value),
    },
    {
      key: 'showCopyFrom',
      kind: 'toggle',
      labelKey: 'options.showCopyFrom',
      order: 3,
      get: () => uiSettings.get().showCopyFrom,
      set: (value) => setUiSetting('showCopyFrom', value),
    },
    {
      key: 'showFindings',
      kind: 'toggle',
      labelKey: 'options.showFindings',
      order: 4,
      get: () => uiSettings.get().showFindings,
      set: (value) => setUiSetting('showFindings', value),
    },
    {
      key: 'showDice',
      kind: 'toggle',
      labelKey: 'options.showDice',
      order: 5,
      get: () => uiSettings.get().showDice,
      set: (value) => setUiSetting('showDice', value),
    },
    {
      key: 'combatEnabled',
      kind: 'toggle',
      isModuleToggle: true,
      labelKey: 'options.combatModuleTitle',
      order: 6,
      get: () => uiSettings.get().combatEnabled,
      set: (value) => setUiSetting('combatEnabled', value),
      children: combatOptionDescriptors(),
    },
  ]);
}
