// Attachments live in IndexedDB; localStorage is too small for photos and PDFs.
const STORE = 'files';

function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('fleet-files', 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, mode);
      const req = op(tx.objectStore(STORE));
      tx.oncomplete = () => { open.result.close(); resolve(req.result); };
      tx.onabort = () => { open.result.close(); reject(tx.error); };
    };
  });
}

export const saveFile = (id: string, file: Blob) => run('readwrite', (s) => s.put(file, id));
export const loadFile = (id: string) => run<Blob | undefined>('readonly', (s) => s.get(id));
export const clearFiles = () => run('readwrite', (s) => s.clear());

export async function downloadAttachment(id: string, name: string) {
  const blob = await loadFile(id);
  if (!blob) return alert('This file is not stored on this device.');
  download(blob, name);
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const toDataURL = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
