const STORAGE_API_BASE = 'api/kv/';

function assertStorageResponseOk(response, operation, key) {
    if (!response.ok) throw new Error(`${operation}(${key}) failed: ${response.status}`);
}

const apiStorageBackend = {
    async get(key) {
        const response = await fetch(STORAGE_API_BASE + encodeURIComponent(key));
        if (response.status === 404) return null;
        assertStorageResponseOk(response, 'storageGet', key);
        return response.text();
    },

    async set(key, value) {
        const response = await fetch(STORAGE_API_BASE + encodeURIComponent(key), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: value
        });
        assertStorageResponseOk(response, 'storageSet', key);
    },

    async delete(key) {
        const response = await fetch(STORAGE_API_BASE + encodeURIComponent(key), { method: 'DELETE' });
        assertStorageResponseOk(response, 'storageDelete', key);
    }
};
