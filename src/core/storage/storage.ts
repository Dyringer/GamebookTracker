import { localStorageBackend } from './local-storage';
import { apiStorageBackend } from './api-storage';

export interface StorageBackend {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

const ACTIVE_GAME_KEY = 'gamebook-tracker-active-id';

let activeStorageBackendPromise: Promise<StorageBackend> | null = null;

async function resolveStorageBackend(): Promise<StorageBackend> {
  if (location.protocol === 'file:') return localStorageBackend;

  try {
    const probeResponse = await fetch(`api/kv/${encodeURIComponent(ACTIVE_GAME_KEY)}`);
    const contentType = probeResponse.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      throw new Error('Save API probe returned HTML — no real save API at this origin');
    }
    return apiStorageBackend;
  } catch (err) {
    console.warn('Save API unreachable, falling back to localStorage:', err);
    return localStorageBackend;
  }
}

async function getStorageBackend(): Promise<StorageBackend> {
  if (!activeStorageBackendPromise) {
    activeStorageBackendPromise = resolveStorageBackend();
  }
  return activeStorageBackendPromise;
}

export async function storageGet(key: string): Promise<string | null> {
  const backend = await getStorageBackend();
  return backend.get(key);
}

export async function storageSet(key: string, value: string): Promise<void> {
  const backend = await getStorageBackend();
  return backend.set(key, value);
}

export async function storageDelete(key: string): Promise<void> {
  const backend = await getStorageBackend();
  return backend.delete(key);
}
