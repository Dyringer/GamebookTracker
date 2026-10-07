import { t } from '../../core/i18n';
import { START_NODE_ID } from '../../core/store/graph-state';
import { playthroughs, createEmptyPlaythrough, addPlaythrough, deletePlaythrough as deletePlaythroughState, switchActivePlaythrough } from '../../core/store/playthroughs-state';

export function createPlaythrough(name: string): void {
  const playthrough = createEmptyPlaythrough(name.trim() || t('playthroughs.defaultName', { n: playthroughs.get().length + 1 }));
  playthrough.nodeStates[START_NODE_ID] = { visited: true };
  addPlaythrough(playthrough);
  switchActivePlaythrough(playthrough.id);
}

export function deletePlaythrough(id: string): void {
  deletePlaythroughState(id, START_NODE_ID, t('playthroughs.defaultFirstName'));
}
