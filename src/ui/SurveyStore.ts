import type { Finding } from './Report';

export interface Pictures {
  /** What the game shows there, with the place marked. */
  shot: Blob | null;
  /** Pictures of the real place the player has added. */
  photos: Blob[];
}
export type Saved = Finding & Pictures;

const NAME = 'gta-gajary-survey', STORE = 'findings';

const wait = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => {
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error ?? new Error('IndexedDB'));
});

function open(): Promise<IDBDatabase> {
  const r = indexedDB.open(NAME, 1);
  r.onupgradeneeded = () => void r.result.createObjectStore(STORE, { keyPath: 'id' });
  return wait(r);
}

async function run<T>(mode: IDBTransactionMode, what: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await wait(what(db.transaction(STORE, mode).objectStore(STORE)));
  } finally {
    db.close();
  }
}

/** What the player has noted down. It stays in this browser until the player opens the form on GitHub and sends it there. */
export const store = {
  all: async (): Promise<Saved[]> => (await run<Saved[]>('readonly', (s) => s.getAll() as IDBRequest<Saved[]>)).sort((a, b) => b.id - a.id),
  put: (f: Saved): Promise<unknown> => run('readwrite', (s) => s.put(f)),
  remove: (id: number): Promise<unknown> => run('readwrite', (s) => s.delete(id)),
};

/** A picture no larger than needed. Drawing it anew also drops what the camera has written into the file, such as where and when it was taken. */
export async function shrink(file: Blob, most = 1600, quality = 0.86): Promise<Blob | null> {
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) return null;
  const k = Math.min(1, most / Math.max(picture.width, picture.height)), c = document.createElement('canvas');
  [c.width, c.height] = [Math.round(picture.width * k), Math.round(picture.height * k)];
  c.getContext('2d')!.drawImage(picture, 0, 0, c.width, c.height);
  picture.close();
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', quality));
}
