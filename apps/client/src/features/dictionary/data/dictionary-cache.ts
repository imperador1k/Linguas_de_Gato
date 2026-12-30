import { dictionaryManifestSchema, type DictionaryManifest } from '@ldg/shared';
import { z } from 'zod';
import { StorageError, openDatabase, parseStoredRecord, requestToPromise, runInTransaction } from '@/lib/storage/indexed-db';
import { sameFiles } from './dictionary-manifest';

/**
 * The Dictionary's own IndexedDB database, apart from `linguas-de-gato` (docs/DICTIONARY.md §2):
 * - it holds only copies of static files, so it can be cleared, evicted or deleted at any time and rebuilt from
 *   the network, without touching learning progress or personal data;
 * - a new dictionary version replaces it wholesale.
 *
 * Every file record carries the dictionary version and the file's sha256, and is read back only for the
 * current manifest's version and checksum: an index of one version is never combined with entries of another.
 *
 * Version history (never edit a released step; add a new one):
 * - v1 (Dictionary stage 4): meta, searchEnglish, searchPortuguese, entries, cefr.
 */
export const DICTIONARY_DB_NAME = 'linguas-de-gato-dictionary';
export const DICTIONARY_DB_VERSION = 1;

export const DICTIONARY_STORES = {
  /** One record, `current`: the manifest whose files the other stores hold. */
  meta: 'meta',
  searchEnglish: 'searchEnglish',
  searchPortuguese: 'searchPortuguese',
  /** One record per entries file, keyed by [version, shard]. */
  entries: 'entries',
  /** Only CEFR layers whose sources may all be redistributed (see publicCefrFile). */
  cefr: 'cefr',
} as const;

export type DictionaryFileStore = 'searchEnglish' | 'searchPortuguese' | 'entries' | 'cefr';
const FILE_STORES: readonly DictionaryFileStore[] = ['searchEnglish', 'searchPortuguese', 'entries', 'cefr'];
const CURRENT = 'current';

export function upgradeDictionaryDatabase(database: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 1) {
    database.createObjectStore(DICTIONARY_STORES.meta, { keyPath: 'key' });
    database.createObjectStore(DICTIONARY_STORES.searchEnglish, { keyPath: 'version' });
    database.createObjectStore(DICTIONARY_STORES.searchPortuguese, { keyPath: 'version' });
    database.createObjectStore(DICTIONARY_STORES.entries, { keyPath: ['version', 'shard'] });
    database.createObjectStore(DICTIONARY_STORES.cefr, { keyPath: 'version' });
  }
}

export interface DictionaryFileKey {
  readonly store: DictionaryFileStore;
  readonly version: string;
  /** For `entries` only. */
  readonly shard?: number;
}

/** A cached file: the JSON exactly as fetched (its bytes matched the manifest's sha256), validated again on every read. */
const fileRecordSchema = z.object({
  version: z.string(),
  shard: z.number().int().nonnegative().optional(),
  sha256: z.string(),
  data: z.unknown(),
});

const metaRecordSchema = z.object({ key: z.literal(CURRENT), manifest: dictionaryManifestSchema, storedAt: z.number() });

export interface DictionaryCache {
  /** The manifest the cached files belong to, or null. */
  readManifest(): Promise<DictionaryManifest | null>;
  /**
   * Makes `manifest` current. When its files differ from the cached manifest's, every cached file is deleted first,
   * in the same transaction, so no file of an older version stays behind. Resolves to whether files were deleted.
   */
  useManifest(manifest: DictionaryManifest): Promise<boolean>;
  /** The cached JSON of a file, or null when it is missing or has another checksum. */
  readFile(key: DictionaryFileKey, sha256: string): Promise<unknown>;
  /** Stores a verified file; false (nothing written) when `key.version` is no longer the current manifest's. */
  writeFile(key: DictionaryFileKey, sha256: string, data: unknown): Promise<boolean>;
  deleteFile(key: DictionaryFileKey): Promise<void>;
  /** Deletes the manifest and every file: the next load rebuilds the cache from the network. */
  clear(): Promise<void>;
  close(): void;
}

function fileKey(key: DictionaryFileKey): IDBValidKey {
  return key.store === 'entries' ? [key.version, key.shard ?? -1] : key.version;
}

export class IndexedDbDictionaryCache implements DictionaryCache {
  constructor(private readonly database: IDBDatabase) {}

  private transaction(stores: string | string[], mode: IDBTransactionMode): IDBTransaction {
    try {
      return this.database.transaction(stores, mode);
    } catch (error) {
      // InvalidStateError: the connection was closed (another tab upgraded or deleted the database).
      throw new StorageError('blocked', undefined, { cause: error });
    }
  }

  async readManifest(): Promise<DictionaryManifest | null> {
    const transaction = this.transaction(DICTIONARY_STORES.meta, 'readonly');
    const record = parseStoredRecord(metaRecordSchema, await requestToPromise(transaction.objectStore(DICTIONARY_STORES.meta).get(CURRENT)), 'dictionary manifest');
    return record?.manifest ?? null;
  }

  async useManifest(manifest: DictionaryManifest): Promise<boolean> {
    const transaction = this.transaction([DICTIONARY_STORES.meta, ...FILE_STORES], 'readwrite');
    return runInTransaction(transaction, async () => {
      const meta = transaction.objectStore(DICTIONARY_STORES.meta);
      const current = parseStoredRecord(metaRecordSchema, await requestToPromise(meta.get(CURRENT)), 'dictionary manifest');
      if (current && sameFiles(current.manifest, manifest)) return false;
      for (const store of FILE_STORES) transaction.objectStore(store).clear();
      meta.put({ key: CURRENT, manifest, storedAt: Date.now() });
      return true;
    });
  }

  async readFile(key: DictionaryFileKey, sha256: string): Promise<unknown> {
    const transaction = this.transaction(key.store, 'readonly');
    const record = parseStoredRecord(fileRecordSchema, await requestToPromise(transaction.objectStore(key.store).get(fileKey(key))), `dictionary ${key.store}`);
    if (!record || record.version !== key.version || record.sha256 !== sha256) return null;
    return record.data;
  }

  async writeFile(key: DictionaryFileKey, sha256: string, data: unknown): Promise<boolean> {
    const transaction = this.transaction([DICTIONARY_STORES.meta, key.store], 'readwrite');
    return runInTransaction(transaction, async () => {
      // Checked inside the write's transaction: a file fetched for a version that was replaced meanwhile is dropped.
      const current = parseStoredRecord(metaRecordSchema, await requestToPromise(transaction.objectStore(DICTIONARY_STORES.meta).get(CURRENT)), 'dictionary manifest');
      if (current?.manifest.version !== key.version) return false;
      const record = key.store === 'entries' ? { version: key.version, shard: key.shard, sha256, data } : { version: key.version, sha256, data };
      transaction.objectStore(key.store).put(record);
      return true;
    });
  }

  async deleteFile(key: DictionaryFileKey): Promise<void> {
    const transaction = this.transaction(key.store, 'readwrite');
    await runInTransaction(transaction, async () => {
      transaction.objectStore(key.store).delete(fileKey(key));
    });
  }

  async clear(): Promise<void> {
    const transaction = this.transaction([DICTIONARY_STORES.meta, ...FILE_STORES], 'readwrite');
    await runInTransaction(transaction, async () => {
      for (const store of [DICTIONARY_STORES.meta, ...FILE_STORES]) transaction.objectStore(store).clear();
    });
  }

  close(): void {
    this.database.close();
  }
}

export function openDictionaryDatabase(factory?: IDBFactory): Promise<IDBDatabase> {
  return openDatabase({ name: DICTIONARY_DB_NAME, version: DICTIONARY_DB_VERSION, upgrade: upgradeDictionaryDatabase, factory });
}

export async function openDictionaryCache(factory?: IDBFactory): Promise<IndexedDbDictionaryCache> {
  return new IndexedDbDictionaryCache(await openDictionaryDatabase(factory));
}

/** Deletes the Dictionary's database (never the app's). Close open connections first, or other tabs block it. */
export function deleteDictionaryDatabase(factory?: IDBFactory): Promise<void> {
  const idb = factory ?? (typeof indexedDB === 'undefined' ? undefined : indexedDB);
  if (!idb) return Promise.reject(new StorageError('unavailable'));
  return new Promise((resolve, reject) => {
    const request = idb.deleteDatabase(DICTIONARY_DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(new StorageError('unknown', undefined, { cause: request.error }));
    request.onblocked = () => reject(new StorageError('blocked'));
  });
}

export type PersistenceState = 'persisted' | 'not-persisted' | 'unsupported';

/**
 * Asks the browser to keep this site's storage under pressure (`navigator.storage.persist()`). The browser may refuse,
 * and an unsupported browser can still evict the cache; the Dictionary works either way, reloading from the network.
 */
export async function requestPersistentStorage(storage: StorageManager | undefined = typeof navigator === 'undefined' ? undefined : navigator.storage): Promise<PersistenceState> {
  if (!storage || typeof storage.persist !== 'function') return 'unsupported';
  try {
    if (typeof storage.persisted === 'function' && (await storage.persisted())) return 'persisted';
    return (await storage.persist()) ? 'persisted' : 'not-persisted';
  } catch {
    return 'not-persisted';
  }
}
