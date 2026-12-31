import {
  checkDictionaryCefrLayer,
  checkDictionaryIndex,
  checkDictionaryShard,
  dictionaryCefrLayerSchema,
  dictionaryEnglishIndexSchema,
  dictionaryPortugueseIndexSchema,
  dictionaryShardSchema,
  type DictionaryCefrLayer,
  type DictionaryEnglishIndex,
  type DictionaryEntry,
  type DictionaryFile,
  type DictionaryManifest,
  type DictionaryPortugueseIndex,
  type DictionaryShard,
} from '@ldg/shared';
import type { ZodType, z } from 'zod';
import { toStorageError, type StorageError } from '@/lib/storage/indexed-db';
import { openDictionaryCache, requestPersistentStorage, type DictionaryCache, type DictionaryFileKey, type PersistenceState } from './dictionary-cache';
import { DEV_DICTIONARY_OPTIONS } from './dev-dictionary-source';
import { DICTIONARY_ROOT, DictionaryLoadError, parseManifest, publicCefrFile, type PublicationPolicy } from './dictionary-manifest';

/**
 * Loads the Dictionary's static files on demand (docs/DICTIONARY.md §2, stage 4):
 * - the manifest first, always from the network (`no-store`), falling back to the cached one when offline;
 * - each other file only when asked for: the English index for search, the Portuguese one when that direction is
 *   used, one entries file per looked-up entry. Nothing is loaded when the app starts.
 *
 * Every fetched file is checked before use and before it is cached: size and sha256 against the manifest, then its
 * Zod contract and the cross-file checks of `@ldg/shared`. A file that fails is never cached; a cached file that no
 * longer validates is deleted and fetched again. Cache problems (quota, a blocked or missing database) never stop
 * loading: the data comes from the network and `cacheProblem()` says why it was not kept.
 */
export interface DictionaryLoaderOptions {
  /** URL folder of `manifest.json`. */
  readonly root?: string;
  readonly fetch?: typeof fetch;
  /** Opens the cache; resolving to null runs without one. Defaults to the `linguas-de-gato-dictionary` database. */
  readonly openCache?: () => Promise<DictionaryCache | null>;
  readonly policy?: PublicationPolicy;
  /** Web Crypto, to check sha256; undefined (e.g. plain http on a LAN address) refuses every file. */
  readonly subtle?: SubtleCrypto | undefined;
  readonly storage?: StorageManager | undefined;
}

export interface LoadedManifest {
  readonly manifest: DictionaryManifest;
  /** `cache`: the network failed and the cached manifest was used; its files load from the cache only. */
  readonly origin: 'network' | 'cache';
}

/** Where an entry lives: what a search result (`entryId`, `shard`) already says. */
export interface EntryRef {
  readonly entryId: string;
  readonly shard: number;
}

export interface DictionaryLoader {
  /** The licence, sources and changes of the files, next to the manifest: a page to link to, never loaded. */
  readonly licenceUrl: string;
  manifest(): Promise<LoadedManifest>;
  version(): Promise<string>;
  englishIndex(): Promise<DictionaryEnglishIndex>;
  portugueseIndex(): Promise<DictionaryPortugueseIndex>;
  shard(position: number): Promise<DictionaryShard>;
  /** One entry, loading only its entries file; null when that file does not hold it. Needs no index. */
  entry(ref: EntryRef): Promise<DictionaryEntry | null>;
  /** The CEFR layer, or null when there is none or it may not be redistributed (then it is never fetched). */
  cefr(): Promise<DictionaryCefrLayer | null>;
  /** The last reason the cache could not be used or written (quota, unavailable…), or null. */
  cacheProblem(): StorageError | null;
  /** Deletes every cached file and the cached manifest; the next calls reload from the network. */
  clearCache(): Promise<void>;
  /** Asks the browser to keep the cache under storage pressure; it may refuse. */
  persist(): Promise<PersistenceState>;
  /** Closes the database connection (before deleting the database, for instance). */
  close(): Promise<void>;
}

const RETRYABLE_STATUS = new Set([408, 425, 429]);
const PUBLIC_POLICY: PublicationPolicy = { allowDevelopmentBuild: false };

function hex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function invalid(what: string, cause?: unknown): DictionaryLoadError {
  return new DictionaryLoadError('invalid', `The dictionary ${what} failed validation and was not used.`, { cause });
}

/** Parses with a contract, then runs the cross-file checks against the manifest. */
function validated<S extends ZodType>(schema: S, raw: unknown, what: string, check: (value: z.infer<S>) => string[]): z.infer<S> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw invalid(what, parsed.error);
  const problems = check(parsed.data);
  if (problems.length > 0) throw invalid(what, problems);
  return parsed.data;
}

export function createDictionaryLoader(options: DictionaryLoaderOptions = {}): DictionaryLoader {
  const root = (options.root ?? DICTIONARY_ROOT).replace(/\/+$/, '');
  const fetchFile = options.fetch ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));
  const policy = options.policy ?? PUBLIC_POLICY;
  const subtle = 'subtle' in options ? options.subtle : globalThis.crypto?.subtle;
  const openCache = options.openCache ?? (() => openDictionaryCache());

  let cachePromise: Promise<DictionaryCache | null> | null = null;
  let manifestPromise: Promise<LoadedManifest> | null = null;
  const files = new Map<string, Promise<unknown>>();
  let problem: StorageError | null = null;

  function noteCacheProblem(error: unknown): void {
    problem = toStorageError(error);
    console.warn('The dictionary cache could not be used; the data comes from the network.', error);
  }

  function cache(): Promise<DictionaryCache | null> {
    cachePromise ??= openCache().catch((error: unknown) => {
      noteCacheProblem(error);
      return null;
    });
    return cachePromise;
  }

  /** Remembers an in-flight or finished load, so repeated calls share it; a failure is forgotten, so a retry refetches. */
  function remember<T>(key: string, load: () => Promise<T>): Promise<T> {
    const existing = files.get(key);
    if (existing) return existing as Promise<T>;
    const promise = load();
    files.set(key, promise);
    promise.catch(() => {
      if (files.get(key) === promise) files.delete(key);
    });
    return promise;
  }

  /**
   * A static host may answer a missing file with the app's own page (200, HTML): that is a 404, not a damaged file.
   * `isManifest`: a missing manifest means no dictionary is published. Any other missing file means its version was
   * replaced by a deploy after this page read the manifest.
   */
  async function download(path: string, init: RequestInit, isManifest = false): Promise<ArrayBuffer> {
    let response: Response;
    try {
      response = await fetchFile(`${root}/${path}`, { ...init, headers: { accept: 'application/json' } });
    } catch (error) {
      throw new DictionaryLoadError('network', "The dictionary couldn't be reached. Check your connection, then try again.", { cause: error });
    }
    const status = response.ok && (response.headers.get('content-type') ?? '').includes('text/html') ? 404 : response.status;
    if (isManifest && status === 404) {
      throw new DictionaryLoadError('missing', 'No dictionary is published with this version of the app.');
    }
    if (!response.ok || status === 404) {
      const retryable = status >= 500 || RETRYABLE_STATUS.has(status);
      throw new DictionaryLoadError('http', `A dictionary file couldn't be loaded (${status}).`, { retryable });
    }
    try {
      return await response.arrayBuffer();
    } catch (error) {
      throw new DictionaryLoadError('network', 'The dictionary download was interrupted. Try again.', { cause: error });
    }
  }

  function parseJson(bytes: ArrayBuffer, what: string): unknown {
    try {
      return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    } catch (error) {
      throw new DictionaryLoadError('corrupt', `The dictionary ${what} is not valid JSON.`, { cause: error });
    }
  }

  async function verify(bytes: ArrayBuffer, file: DictionaryFile): Promise<void> {
    if (!subtle) throw new DictionaryLoadError('unsupported', "This browser can't check the dictionary files here; open the app over a secure connection.");
    if (bytes.byteLength !== file.bytes || hex(await subtle.digest('SHA-256', bytes)) !== file.sha256) {
      // A deployment in progress (a new manifest, an old file still cached by a proxy) can cause this: worth a retry.
      throw new DictionaryLoadError('corrupt', 'A dictionary file does not match its checksum and was not used.', { retryable: true });
    }
  }

  async function loadManifest(): Promise<LoadedManifest> {
    const store = await cache();
    let bytes: ArrayBuffer;
    try {
      bytes = await download('manifest.json', { cache: 'no-store' }, true);
    } catch (error) {
      // Offline or a temporary server error: the cached manifest still describes the cached files.
      if (!(error instanceof DictionaryLoadError) || !error.retryable || !store) throw error;
      let cached: DictionaryManifest | null = null;
      try {
        cached = await store.readManifest();
      } catch (cacheError) {
        noteCacheProblem(cacheError);
      }
      if (!cached) throw error;
      return { manifest: parseManifest(cached, policy), origin: 'cache' };
    }
    const manifest = parseManifest(parseJson(bytes, 'manifest'), policy);
    if (store) {
      try {
        await store.useManifest(manifest);
      } catch (error) {
        // Cached files are keyed by version and checksum, so a failed switch cannot mix versions; it only stops caching.
        noteCacheProblem(error);
      }
    }
    return { manifest, origin: 'network' };
  }

  function manifest(): Promise<LoadedManifest> {
    if (!manifestPromise) {
      const promise = loadManifest();
      manifestPromise = promise;
      promise.catch(() => {
        if (manifestPromise === promise) manifestPromise = null;
      });
    }
    return manifestPromise;
  }

  /** Cache first, then the network. `parse` validates (throwing a DictionaryLoadError) both a cached and a fetched file. */
  function loadFile<T>(loaded: LoadedManifest, key: DictionaryFileKey, file: DictionaryFile, parse: (raw: unknown) => T): Promise<T> {
    return remember(`${key.version}\u0000${file.path}`, async () => {
      const store = await cache();
      if (store) {
        try {
          const cached = await store.readFile(key, file.sha256);
          if (cached !== null && cached !== undefined) {
            try {
              return parse(cached);
            } catch {
              // Damaged in storage: drop it and fetch a fresh copy.
              await store.deleteFile(key);
            }
          }
        } catch (error) {
          noteCacheProblem(error);
        }
      }
      if (loaded.origin === 'cache') {
        // Offline with a cached manifest: there is no network copy to fall back on.
        throw new DictionaryLoadError('network', "This part of the dictionary isn't saved on this device. Connect, then try again.");
      }
      const bytes = await download(file.path, {});
      await verify(bytes, file);
      const raw = parseJson(bytes, 'file');
      const value = parse(raw);
      if (store) {
        try {
          await store.writeFile(key, file.sha256, raw);
        } catch (error) {
          noteCacheProblem(error);
        }
      }
      return value;
    });
  }

  async function englishIndex(): Promise<DictionaryEnglishIndex> {
    const loaded = await manifest();
    const { manifest: current } = loaded;
    return loadFile(loaded, { store: 'searchEnglish', version: current.version }, current.files.searchEnglish, (raw) =>
      validated(dictionaryEnglishIndexSchema, raw, 'English index', (index) => checkDictionaryIndex(current, index)),
    );
  }

  async function portugueseIndex(): Promise<DictionaryPortugueseIndex> {
    const loaded = await manifest();
    const { manifest: current } = loaded;
    return loadFile(loaded, { store: 'searchPortuguese', version: current.version }, current.files.searchPortuguese, (raw) =>
      validated(dictionaryPortugueseIndexSchema, raw, 'Portuguese index', (index) => checkDictionaryIndex(current, index)),
    );
  }

  async function shard(position: number): Promise<DictionaryShard> {
    const loaded = await manifest();
    const { manifest: current } = loaded;
    const file = current.files.entries[position];
    if (!Number.isInteger(position) || !file) throw new DictionaryLoadError('invalid', `The dictionary has no entries file ${position}.`);
    return loadFile(loaded, { store: 'entries', version: current.version, shard: position }, file, (raw) =>
      validated(dictionaryShardSchema, raw, 'entries file', (value) => checkDictionaryShard(current, value, position)),
    );
  }

  async function cefr(): Promise<DictionaryCefrLayer | null> {
    const loaded = await manifest();
    const { manifest: current } = loaded;
    const file = publicCefrFile(current);
    if (!file) return null;
    return loadFile(loaded, { store: 'cefr', version: current.version }, file, (raw) =>
      validated(dictionaryCefrLayerSchema, raw, 'CEFR layer', (layer) => checkDictionaryCefrLayer(current, layer)),
    );
  }

  return {
    licenceUrl: `${root}/LICENSE.txt`,
    manifest,
    version: async () => (await manifest()).manifest.version,
    englishIndex,
    portugueseIndex,
    shard,
    entry: async (ref) => (await shard(ref.shard)).entries.find((entry) => entry.id === ref.entryId) ?? null,
    cefr,
    cacheProblem: () => problem,
    async clearCache() {
      files.clear();
      manifestPromise = null;
      const store = await cache();
      await store?.clear();
      problem = null;
    },
    persist: () => requestPersistentStorage(options.storage),
    async close() {
      const store = await (cachePromise ?? Promise.resolve(null));
      store?.close();
      cachePromise = null;
      manifestPromise = null;
      files.clear();
    },
  };
}

/**
 * The app's loader. Creating it fetches nothing; each method loads what it needs.
 * - Production: the public static files under `/content/dictionary`, release builds only.
 * - Dev server only: the options of `dev-dictionary-source.ts`. `import.meta.env.DEV` is the constant false in a
 *   production build, so that module is tree-shaken out of the bundle and its source maps.
 */
export const dictionaryLoader = createDictionaryLoader(import.meta.env.DEV && import.meta.env.VITE_DICTIONARY_PILOT === 'true' ? DEV_DICTIONARY_OPTIONS : {});
