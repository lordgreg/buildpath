import { beforeEach, describe, expect, it } from 'vitest';
import type { WriteSnapshot } from './snapshot.ts';
import {
  clearDirectoryHandle,
  loadDirectoryHandle,
  loadWriteSnapshot,
  saveDirectoryHandle,
  saveWriteSnapshot,
} from './handles.ts';

type Request<T> = IDBRequest<T> & { onsuccess: ((event: Event) => void) | null };

function installIndexedDb(): Map<string, unknown> {
  const records = new Map<string, unknown>();
  const indexedDB = {
    open: () => {
      const request = {
        result: undefined as typeof database | undefined,
        onsuccess: null as ((event: Event) => void) | null,
      };
      queueMicrotask(() => {
        request.result = database;
        request.onsuccess?.({ target: request } as unknown as Event);
      });
      return request;
    },
  };
  const database = {
    createObjectStore: () => {},
    close: () => {},
    transaction: () => {
      const tx: {
        oncomplete: (() => void) | null;
        objectStore: () => IDBObjectStore;
        pending: number;
      } = {
        oncomplete: null,
        pending: 0,
        objectStore: () => store as unknown as IDBObjectStore,
      };
      const finish = () => {
        queueMicrotask(() => {
          if (tx.pending === 0) tx.oncomplete?.();
        });
      };
      const request = <T>(run: () => T): Request<T> => {
        tx.pending += 1;
        const result: { result?: T; onsuccess: ((event: Event) => void) | null } = {
          onsuccess: null,
        };
        queueMicrotask(() => {
          result.result = run();
          result.onsuccess?.({ target: result } as unknown as Event);
          tx.pending -= 1;
          finish();
        });
        return result as Request<T>;
      };
      const store = {
        get: (key: IDBValidKey) => request(() => records.get(String(key))),
        put: (value: unknown, key: IDBValidKey) =>
          request(() => {
            records.set(String(key), value);
            return key;
          }),
        delete: (key: IDBValidKey) =>
          request(() => {
            records.delete(String(key));
            return undefined;
          }),
      };
      return tx;
    },
  };
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: indexedDB });
  return records;
}

let records: Map<string, unknown>;

beforeEach(() => {
  records = installIndexedDb();
});

describe('game-scoped folder storage', () => {
  it('keeps PoE 2 handles and same-name write snapshots separate from seeded PoE 1 records', async () => {
    const legacyHandle = { name: 'legacy-poe1' } as FileSystemDirectoryHandle;
    const poe2Handle = { name: 'poe2-folder' } as FileSystemDirectoryHandle;
    records.set('filters-directory', legacyHandle);
    const poe1Snapshot: WriteSnapshot = {
      fileName: 'same.filter',
      selection: {} as WriteSnapshot['selection'],
      rules: [],
      textHash: 'poe1',
      appVersion: '1',
      presetVersion: 'poe1-preset',
      formatVersion: 1,
    };
    const poe2Snapshot = { ...poe1Snapshot, textHash: 'poe2', presetVersion: 'poe2-preset' };
    records.set('filters-writes', { 'same.filter': poe1Snapshot });

    expect(await loadDirectoryHandle('poe2')).toBeNull();
    expect(records.get('filters-directory')).toBe(legacyHandle);
    expect(await loadWriteSnapshot('same.filter', 'poe2')).toBeNull();
    await saveDirectoryHandle(poe2Handle, 'poe2');
    await saveWriteSnapshot(poe2Snapshot, 'poe2');

    expect(await loadDirectoryHandle('poe1')).toBe(legacyHandle);
    expect(await loadDirectoryHandle('poe2')).toBe(poe2Handle);
    expect(await loadWriteSnapshot('same.filter', 'poe1')).toEqual(poe1Snapshot);
    expect(await loadWriteSnapshot('same.filter', 'poe2')).toEqual(poe2Snapshot);
    await clearDirectoryHandle('poe2');
    expect(await loadDirectoryHandle('poe1')).toBe(legacyHandle);
    expect(await loadWriteSnapshot('same.filter', 'poe1')).toEqual(poe1Snapshot);
    expect(await loadDirectoryHandle('poe2')).toBeNull();
  });
});
