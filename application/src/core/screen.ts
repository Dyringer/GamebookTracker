import { Signal } from './store/signal';

export type Screen = 'menu' | 'graph' | 'findings-list';

export const currentScreen = new Signal<Screen | null>(null);

export function showScreen(screen: Screen): void {
  currentScreen.set(screen);
}
