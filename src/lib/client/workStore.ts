import type { PopArtItem } from "@/lib/types";

const DATABASE_NAME = "tobidasu-e";
const STORE_NAME = "works";
/** ブラウザによっては、保存領域を開く処理が返ってこないことがある。 */
const OPEN_TIMEOUT_MILLISECONDS = 4000;

let databasePromise: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  databasePromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    setTimeout(() => reject(new Error("IndexedDB did not respond")), OPEN_TIMEOUT_MILLISECONDS);
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error: unknown) => {
    databasePromise = undefined;
    throw error;
  });
  return databasePromise;
}

async function run<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const request = operation(transaction.objectStore(STORE_NAME));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export async function listWorks(): Promise<PopArtItem[]> {
  const works = await run<PopArtItem[]>("readonly", (store) => store.getAll());
  return works.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveWork(work: PopArtItem): Promise<void> {
  await run("readwrite", (store) => store.put(work));
}

export async function deleteWork(id: string): Promise<void> {
  await run("readwrite", (store) => store.delete(id));
}
