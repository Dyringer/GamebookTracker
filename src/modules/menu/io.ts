import { t } from '../../core/i18n';
import { storageGet } from '../../core/storage/storage';
import { showToast } from '../shared-ui/toast';
import { gameSaveKey, importGameFromSaveObject, switchToGame } from './games';
import type { SaveGame } from '../../core/types';

function sanitizeFilename(title: string): string {
  return title.replace(/[^a-zA-Z0-9ąśćężźółŃĄŚĆĘŻŹÓŁ]/g, '_');
}

function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', url);
  downloadAnchor.setAttribute('download', filename);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportGame(id: string): Promise<void> {
  const saveValue = await storageGet(gameSaveKey(id));
  if (!saveValue) {
    showToast(t('toast.gameLoadFailed'));
    return;
  }

  const saveObj: SaveGame = JSON.parse(saveValue);
  const title = saveObj.gameTitle || t('menu.defaultExportFilenameSlug');
  downloadJson(`${sanitizeFilename(title)}_save.json`, saveObj);
}

export function importDataFromFile(file: File): void {
  const fileReader = new FileReader();

  fileReader.onload = async (e) => {
    try {
      const content = JSON.parse(e.target?.result as string);
      if (!content || !Array.isArray(content.nodes) || !Array.isArray(content.edges)) {
        throw new Error('Missing required "nodes"/"edges" fields in the file.');
      }
      const newId = await importGameFromSaveObject(content);
      await switchToGame(newId);
      showToast(t('toast.importedAsNewGame'));
    } catch (err) {
      console.error('Failed to load file:', err);
      showToast(t('toast.importInvalidFile'));
    }
  };

  fileReader.onerror = () => {
    showToast(t('toast.importReadError'));
  };

  fileReader.readAsText(file);
}
