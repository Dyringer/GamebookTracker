import { t } from '../../core/i18n';
import { buildSaveObject, loadGameState } from '../../core/save';
import { gameTitle, totalParagraphs } from '../../core/store/game-meta-state';
import { nodes, edges, subscribeToDataSetChanges } from '../../core/store/graph-state';
import { uiSettings, layoutMode, physicsConfig } from '../../core/store/ui-state';
import { playthroughs, activePlaythroughId } from '../../core/store/playthroughs-state';
import { storageSet, storageGet } from '../../core/storage/storage';
import { showToast } from '../shared-ui/toast';
import { getActiveGameId, gameSaveKey, touchActiveGameRegistryEntryLocked, withGameStateLock } from './games';

function debounce<Args extends unknown[]>(fn: (...args: Args) => void, delay: number): { (...args: Args): void; flush(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pendingArgs: Args | undefined;

  const run = () => {
    timer = undefined;
    const args = pendingArgs!;
    pendingArgs = undefined;
    fn(...args);
  };
  const debounced = (...args: Args) => {
    clearTimeout(timer);
    pendingArgs = args;
    timer = setTimeout(run, delay);
  };
  debounced.flush = () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    run();
  };
  return debounced;
}

const SUCCESS_TOAST_MIN_INTERVAL_MS = 10000;
let autosaveWasFailing = false;
let nextSuccessToastAt = 0;

export async function autosaveState(): Promise<void> {
  try {
    await withGameStateLock(async () => {
      const activeId = await getActiveGameId();
      if (!activeId) return;

      const stateObj = buildSaveObject({ gameTitle: gameTitle.get() });
      await Promise.all([storageSet(gameSaveKey(activeId), JSON.stringify(stateObj)), touchActiveGameRegistryEntryLocked(activeId, stateObj)]);
    });

    if (autosaveWasFailing || Date.now() >= nextSuccessToastAt) {
      autosaveWasFailing = false;
      nextSuccessToastAt = Date.now() + SUCCESS_TOAST_MIN_INTERVAL_MS;
      showToast(t('toast.autosaveSaved'));
    }
  } catch (err) {
    console.warn('Autosave unavailable:', err);
    if (!autosaveWasFailing) {
      autosaveWasFailing = true;
      showToast(t('toast.autosaveFailed'), 5000);
    }
  }
}

const debouncedAutosaveFn = debounce(autosaveState, 600);
export const debouncedAutosave: (() => void) & { flush(): void } = debouncedAutosaveFn;

function flushAutosaveOnUnload(): void {
  debouncedAutosaveFn.flush();
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushAutosaveOnUnload);
  window.addEventListener('beforeunload', flushAutosaveOnUnload);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushAutosaveOnUnload();
  });
}

export async function tryLoadAutosave(): Promise<boolean> {
  const activeId = await getActiveGameId();
  if (!activeId) return false;

  const value = await storageGet(gameSaveKey(activeId));
  if (!value) return false;

  loadGameState(JSON.parse(value));
  return true;
}

let autosaveWired = false;

export function wireAutosave(): void {
  if (autosaveWired) return;
  autosaveWired = true;

  const trigger = () => debouncedAutosave();
  subscribeToDataSetChanges(nodes, trigger);
  subscribeToDataSetChanges(edges, trigger);
  uiSettings.subscribe(trigger);
  layoutMode.subscribe(trigger);
  physicsConfig.subscribe(trigger);
  gameTitle.subscribe(trigger);
  totalParagraphs.subscribe(trigger);
  playthroughs.subscribe(trigger);
  activePlaythroughId.subscribe(trigger);
}
