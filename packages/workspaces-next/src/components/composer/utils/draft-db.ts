import { DRAFT_MAX_AGE_MS, DRAFTS_DB } from "../composer-constants";
import type { ComposerAttachment } from "../composer-types";

export interface SavedDraft {
  key: string;
  text: string;
  attachments: ComposerAttachment[];
  at: number;
}

const STORE = "drafts";
let opening: Promise<IDBDatabase> | null = null;

const asPromise = <Result>(request: IDBRequest<Result>) =>
  new Promise<Result>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

// IndexedDB and not localStorage: a draft can carry pasted images, and the 5 MB of localStorage go fast.
const openDb = () => {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DRAFTS_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "key" });
    request.onsuccess = () => {
      const db = request.result;
      void pruneOld(db);
      resolve(db);
    };
    request.onerror = () => {
      opening = null;
      reject(request.error);
    };
  });
  return opening;
};

const pruneOld = async (db: IDBDatabase) => {
  const store = db.transaction(STORE, "readwrite").objectStore(STORE);
  const all = await asPromise(store.getAll() as IDBRequest<SavedDraft[]>);
  for (const draft of all) if (Date.now() - draft.at > DRAFT_MAX_AGE_MS) store.delete(draft.key);
};

export const readDraft = async (key: string) => {
  const db = await openDb();
  return (await asPromise(db.transaction(STORE).objectStore(STORE).get(key) as IDBRequest<SavedDraft | undefined>)) ?? null;
};

export const writeDraft = async (key: string, text: string, attachments: ComposerAttachment[]) => {
  const store = (await openDb()).transaction(STORE, "readwrite").objectStore(STORE);
  if (!text.trim() && !attachments.length) await asPromise(store.delete(key));
  else await asPromise(store.put({ key, text, attachments, at: Date.now() } satisfies SavedDraft));
};
