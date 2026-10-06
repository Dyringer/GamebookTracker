import { Signal } from './signal';

export const gameTitle = new Signal<string>('');
export const totalParagraphs = new Signal<number | null>(null);

export function setGameTitle(title: string): void {
  gameTitle.set(title);
}

export function setTotalParagraphs(value: number | null): void {
  const normalized = value !== null && Number.isFinite(value) && value > 0 ? Math.floor(value) : null;
  if (normalized !== totalParagraphs.get()) totalParagraphs.set(normalized);
}
