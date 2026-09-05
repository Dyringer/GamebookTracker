const localStorageBackend = {
    async get(key) {
        return localStorage.getItem(key);
    },

    async set(key, value) {
        localStorage.setItem(key, value);
    },

    async delete(key) {
        localStorage.removeItem(key);
    }
};
