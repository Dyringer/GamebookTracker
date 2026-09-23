import type { StorageBackend } from './storage';

const STORAGE_API_BASE = 'api/kv/';

const REQUEST_TIMEOUT_MS = 10000;

function assertStorageResponseOk(response: Response, operation: string, key: string): void {
  if (!response.ok) throw new Error(`${operation}(${key}) failed: ${response.status}`);
}

async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export const apiStorageBackend: StorageBackend = {
  async get(key) {
    const response = await fetchWithTimeout(STORAGE_API_BASE + encodeURIComponent(key));
    if (response.status === 404) return null;
    assertStorageResponseOk(response, 'storageGet', key);
    return response.text();
  },

  async set(key, value) {
    const response = await fetchWithTimeout(STORAGE_API_BASE + encodeURIComponent(key), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: value,
    });
    assertStorageResponseOk(response, 'storageSet', key);
  },

  async delete(key) {
    const response = await fetchWithTimeout(STORAGE_API_BASE + encodeURIComponent(key), { method: 'DELETE' });
    assertStorageResponseOk(response, 'storageDelete', key);
  },
};
