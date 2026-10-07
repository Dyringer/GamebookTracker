import { Signal } from '../../core/store/signal';
import { t } from '../../core/i18n';
import type { PlayerItem } from '../../core/types';

export function createDefaultPlayerItems(): PlayerItem[] {
  return [
    { id: 1, name: t('item.defaultHp'), value: 10, type: 'stat' },
    { id: 2, name: t('item.defaultGold'), value: 0, type: 'item' },
    { id: 3, name: t('item.defaultKeys'), value: 0, type: 'item' },
  ];
}

export const playerItems = new Signal<PlayerItem[]>(createDefaultPlayerItems());

export function setPlayerItemsState(items: PlayerItem[]): void {
  playerItems.set(items);
}
