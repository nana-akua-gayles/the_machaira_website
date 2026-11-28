
const DB_NAME = "machaira-query-cache";
const STORE_NAME = "queries";
const DB_VERSION = 1;

const memoryCache = new Map();
const pendingRequests = new Map();
const keyVersions = new Map();

let databasePromise = null;

function getKeyVersion(key) {
  return keyVersions.get(key) || 0;
}

function bumpKeyVersion(key) {
  keyVersions.set(key, getKeyVersion(key) + 1);
}

function openDatabase() {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }

  if (!databasePromise) {
    databasePromise = new Promise((resolve) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, {
            keyPath: "key",
          });
        }
      };

      request.onsuccess = () => {
        const db = request.result;

        db.onversionchange = () => {
          db.close();
          databasePromise = null;
        };

        resolve(db);
      };

      request.onerror = () => {
        databasePromise = null;
        resolve(null);
      };

      request.onblocked = () => {
        databasePromise = null;
        resolve(null);
      };
    });
  }

  return databasePromise;
}

async function readPersistentCache(key) {
  try {
    const db = await openDatabase();
    if (!db) return null;

    return await new Promise((resolve) => {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(key);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => resolve(null);
      transaction.onabort = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writePersistentCache(entry, isCurrent) {
  try {
    const db = await openDatabase();
    if (!db || !isCurrent()) return;

    await new Promise((resolve) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");

      transaction.objectStore(STORE_NAME).put(entry);

      transaction.oncomplete = resolve;
      transaction.onerror = resolve;
      transaction.onabort = resolve;
    });
  } catch {
    // Persistent caching must never break the website.
  }
}

export async function cachedQuery(
  key,
  fetcher,
  { ttl = 5 * 60 * 1000, persist = true } = {}
) {
  const now = Date.now();

  const memoryEntry = memoryCache.get(key);

  if (memoryEntry && memoryEntry.expiresAt > now) {
    return memoryEntry.data;
  }

  if (pendingRequests.has(key)) {
    return pendingRequests.get(key);
  }

  const request = (async () => {
    // Retry if this request is invalidated while running.
    while (true) {
      const requestVersion = getKeyVersion(key);

      const isCurrent = () =>
        getKeyVersion(key) === requestVersion;

      if (persist) {
        const storedEntry = await readPersistentCache(key);

        if (!isCurrent()) continue;

        if (storedEntry && storedEntry.expiresAt > Date.now()) {
          memoryCache.set(key, storedEntry);
          return storedEntry.data;
        }
      }

      const data = await fetcher();

      // Do not save an outdated response.
      if (!isCurrent()) continue;

      const entry = {
        key,
        data,
        expiresAt: Date.now() + ttl,
      };

      memoryCache.set(key, entry);

      if (persist) {
        await writePersistentCache(entry, isCurrent);
      }

      // An invalidation during the write requires a fresh fetch.
      if (!isCurrent()) continue;

      return data;
    }
  })();

  pendingRequests.set(key, request);

  try {
    return await request;
  } finally {
    // Only remove the request if it is still the registered one.
    if (pendingRequests.get(key) === request) {
      pendingRequests.delete(key);
    }
  }
}

export async function invalidateCache(key) {
  bumpKeyVersion(key);
  memoryCache.delete(key);

  try {
    const db = await openDatabase();
    if (!db) return;

    await new Promise((resolve) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");

      transaction.objectStore(STORE_NAME).delete(key);

      transaction.oncomplete = resolve;
      transaction.onerror = resolve;
      transaction.onabort = resolve;
    });
  } catch {
    // Ignore cache cleanup errors.
  }
}

export async function invalidateCachePrefix(prefix) {
  // Invalidate all matching in-memory and in-flight requests.
  const matchingKeys = new Set([
    ...memoryCache.keys(),
    ...pendingRequests.keys(),
    ...keyVersions.keys(),
  ]);

  for (const key of matchingKeys) {
    if (key.startsWith(prefix)) {
      bumpKeyVersion(key);
      memoryCache.delete(key);
    }
  }

  try {
    const db = await openDatabase();
    if (!db) return;

    await new Promise((resolve) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const request = store.openCursor();

      request.onsuccess = () => {
        const cursor = request.result;

        if (!cursor) return;

        if (
          typeof cursor.key === "string" &&
          cursor.key.startsWith(prefix)
        ) {
          cursor.delete();
        }

        cursor.continue();
      };

      transaction.oncomplete = resolve;
      transaction.onerror = resolve;
      transaction.onabort = resolve;
      request.onerror = resolve;
    });
  } catch {
    // Ignore cache cleanup errors.
  }
}
