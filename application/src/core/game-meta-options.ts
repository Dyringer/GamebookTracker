import { registerOptions } from './options-registry';
import { totalParagraphs, setTotalParagraphs } from './store/game-meta-state';

export function registerGameMetaOptions(): void {
  registerOptions('game', 'options.categoryGame', 0, [
    {
      key: 'totalParagraphs',
      kind: 'number',
      labelKey: 'options.totalParagraphsLabel',
      hintKey: 'options.totalParagraphsHint',
      order: 0,
      min: 1,
      get: () => totalParagraphs.get(),
      set: (value) => setTotalParagraphs(value),
    },
  ]);
}
