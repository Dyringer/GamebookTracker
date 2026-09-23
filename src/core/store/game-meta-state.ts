import { Signal } from './signal';

export const gameTitle = new Signal<string>('');

export function setGameTitle(title: string): void {
  gameTitle.set(title);
}
