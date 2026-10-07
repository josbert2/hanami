import type { ThreadItem } from "./thread-types";

// Transcripts kept in IndexedDB between visits, so a session opened cold paints right away from the last copy while
// the server's is on its way. The server's copy always replaces it; this one is only ever shown, never edited.
const DB_NAME = "workspaces-next";
const STORE = "sessions";
const MAX_SESSIONS = 40;

interface CachedSession {
  key: string;
  items: ThreadItem[];
  savedAt: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

const openDb = () => {
  dbPromise ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "key" }).createIndex("savedAt", "savedAt");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
};

const cacheKey = (workspaceId: string, sessionId: string) => `${workspaceId}/${sessionId}`;

export const readCachedSession = async (workspaceId: string, sessionId: string): Promise<ThreadItem[] | null> => {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    const request = db.transaction(STORE).objectStore(STORE).get(cacheKey(workspaceId, sessionId));
    request.onsuccess = () => resolve((request.result as CachedSession | undefined)?.items ?? null);
    request.onerror = () => resolve(null);
  });
};

export const saveCachedSession = async (workspaceId: string, sessionId: string, items: ThreadItem[]) => {
  const db = await openDb();
  if (!db || !items.length) return;
  const store = db.transaction(STORE, "readwrite").objectStore(STORE);
  store.put({ key: cacheKey(workspaceId, sessionId), items, savedAt: Date.now() } satisfies CachedSession);
  // Only the most recently opened sessions stay: the oldest copies go first.
  const count = store.count();
  count.onsuccess = () => {
    let extra = count.result - MAX_SESSIONS;
    if (extra <= 0) return;
    const cursor = store.index("savedAt").openCursor();
    cursor.onsuccess = () => {
      if (!cursor.result || extra-- <= 0) return;
      cursor.result.delete();
      cursor.result.continue();
    };
  };
};
