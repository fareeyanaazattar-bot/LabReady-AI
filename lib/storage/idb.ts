/**
 * A small IndexedDB wrapper, and the project's one database definition.
 *
 * Everything LabReady AI keeps in the browser lives in a single database with a
 * single version and a single upgrade path. That matters: IndexedDB fires
 * `onupgradeneeded` once per database version, so three modules opening the same
 * database at the same version would each create only their own store and the
 * later ones would find nothing. One config, all stores, no ordering problem.
 *
 * Why IndexedDB rather than `localStorage`:
 *
 * - A student experiment is a structured record with nested lists and, if they
 *   attach one, a diagram image. `localStorage` is a string map capped at about
 *   5 MB for the whole origin; one attached PNG can be most of that.
 * - `localStorage` is synchronous and blocks the main thread on every read.
 * - Records here are read once and kept in memory, which is what IndexedDB's
 *   async API is shaped for.
 *
 * No dependency is used. This is roughly a hundred lines of promise wrapping
 * over the four operations the app needs.
 */

export type DatabaseConfig = {
  database: string;
  version: number;
  /** Every store the database holds. Created together on first open. */
  stores: readonly string[];
};

/**
 * The project's database.
 *
 * Bumping `version` is the migration hook: add the new store name to `stores`
 * and existing browsers upgrade in place without losing records.
 */
export const LABREADY_DB: DatabaseConfig = {
  database: "labready-ai",
  version: 2,
  stores: ["experiments", "activity", "conversations", "viva-quiz-attempts"],
};

/** The four operations every module needs. Deliberately this small. */
export type Collection<T extends { id: string }> = {
  all(): Promise<T[]>;
  put(record: T): Promise<void>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
};

/**
 * Whether this environment can use IndexedDB at all.
 *
 * False during server rendering (there is no `indexedDB` global) and in some
 * private-browsing modes, which is why every caller has a fallback.
 */
export function indexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== "undefined" && indexedDB !== null;
  } catch {
    return false;
  }
}

const connections = new Map<string, Promise<IDBDatabase>>();

function openDatabase(config: DatabaseConfig): Promise<IDBDatabase> {
  const key = `${config.database}@${config.version}`;
  const existing = connections.get(key);
  if (existing) return existing;

  const opened = new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest;

    try {
      request = indexedDB.open(config.database, config.version);
    } catch (error) {
      reject(error instanceof Error ? error : new Error("IndexedDB refused to open"));
      return;
    }

    request.onupgradeneeded = () => {
      const database = request.result;
      for (const store of config.stores) {
        if (!database.objectStoreNames.contains(store)) {
          database.createObjectStore(store, { keyPath: "id" });
        }
      }
    };

    request.onsuccess = () => {
      const database = request.result;
      // A version change from another tab closes this connection; drop the
      // cache so the next call reopens at the new version instead of failing.
      database.onversionchange = () => {
        database.close();
        connections.delete(key);
      };
      resolve(database);
    };

    request.onerror = () => {
      reject(request.error ?? new Error("IndexedDB refused to open"));
    };

    request.onblocked = () => {
      reject(new Error("IndexedDB is blocked by another tab"));
    };
  });

  connections.set(key, opened);
  // A failed open must not poison the cache for the rest of the session.
  opened.catch(() => connections.delete(key));

  return opened;
}

function run<T>(
  config: DatabaseConfig,
  store: string,
  mode: IDBTransactionMode,
  work: (objectStore: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDatabase(config).then(
    (database) =>
      new Promise<T>((resolve, reject) => {
        const transaction = database.transaction(store, mode);
        const request = work(transaction.objectStore(store));

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
        transaction.onabort = () =>
          reject(transaction.error ?? new Error("IndexedDB transaction aborted"));
      }),
  );
}

/** A collection backed by one object store. */
export function idbCollection<T extends { id: string }>(
  config: DatabaseConfig,
  store: string,
): Collection<T> {
  return {
    all: () => run<T[]>(config, store, "readonly", (objectStore) => objectStore.getAll()),
    put: async (record) => {
      await run(config, store, "readwrite", (objectStore) => objectStore.put(record));
    },
    remove: async (id) => {
      await run(config, store, "readwrite", (objectStore) => objectStore.delete(id));
    },
    clear: async () => {
      await run(config, store, "readwrite", (objectStore) => objectStore.clear());
    },
  };
}

/**
 * The fallback collection: a map in memory, for this visit only.
 *
 * Used when IndexedDB is unavailable or refuses to open. The feature keeps
 * working for the session and the UI says the records were not stored — which
 * is the honest outcome, and better than a save button that silently does
 * nothing.
 */
export function memoryCollection<T extends { id: string }>(): Collection<T> {
  const rows = new Map<string, T>();

  return {
    all: async () => Array.from(rows.values()),
    put: async (record) => {
      rows.set(record.id, record);
    },
    remove: async (id) => {
      rows.delete(id);
    },
    clear: async () => {
      rows.clear();
    },
  };
}
