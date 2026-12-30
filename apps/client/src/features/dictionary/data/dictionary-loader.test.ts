import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { searchEnglish } from '@ldg/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_DB_NAME, STORES, openAppDatabase } from '@/lib/storage/app-database';
import { StorageError, requestToPromise } from '@/lib/storage/indexed-db';
import { DICTIONARY_DB_NAME, IndexedDbDictionaryCache, deleteDictionaryDatabase, openDictionaryCache, openDictionaryDatabase, requestPersistentStorage } from './dictionary-cache';
import { fakeServer, fixtureBuild, rewrite, storeRecords } from './dictionary-fixtures.test-helpers';
import { createDictionaryLoader, type DictionaryLoaderOptions } from './dictionary-loader';
import { DictionaryLoadError } from './dictionary-manifest';

let factory: IDBFactory;

beforeEach(() => {
  factory = new IDBFactory();
  // The loader warns when it falls back to the network; the tests assert the outcome instead.
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function session(server: ReturnType<typeof fakeServer>, options: DictionaryLoaderOptions = {}) {
  return createDictionaryLoader({ fetch: server.fetch, openCache: () => openDictionaryCache(factory), ...options });
}

async function rejection(promise: Promise<unknown>): Promise<DictionaryLoadError> {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  );
  if (!(error instanceof DictionaryLoadError)) throw new Error(`Expected a DictionaryLoadError, got ${String(error)}`);
  return error;
}

/** A Trainer record in the app's own database, to prove the Dictionary never touches it. */
async function saveTrainerData(): Promise<void> {
  const database = await openAppDatabase(factory);
  const transaction = database.transaction(STORES.vocabularyEntries, 'readwrite');
  transaction.objectStore(STORES.vocabularyEntries).put({ id: 'personal-1', key: 'rely on', progress: 'learning' });
  await new Promise((resolve) => (transaction.oncomplete = resolve));
  database.close();
}

async function trainerData(): Promise<unknown[]> {
  const database = await openAppDatabase(factory);
  try {
    return await requestToPromise(database.transaction(STORES.vocabularyEntries, 'readonly').objectStore(STORES.vocabularyEntries).getAll());
  } finally {
    database.close();
  }
}

describe('Dictionary loader', () => {
  it('fetches nothing until asked, then only the manifest and the file it needs', async () => {
    const server = fakeServer(await fixtureBuild());
    const loader = session(server);
    expect(server.requests).toEqual([]);
    const index = await loader.englishIndex();
    expect(searchEnglish(index, 'book')[0]?.entryId).toBe('en:book:noun');
    // No entries file is loaded to search: only the manifest and the English index.
    expect(server.requests).toEqual(['manifest.json', 'en-pt/0.1.0/search-en.json']);
  });

  it('1. the first lookup downloads, validates and caches the files', async () => {
    const server = fakeServer(await fixtureBuild());
    const loader = session(server);
    const index = await loader.englishIndex();
    const [result] = searchEnglish(index, 'book');
    const entry = await loader.entry({ entryId: result!.entryId, shard: result!.shard });
    expect(entry?.lemma).toBe('book');
    expect(server.requests).toEqual(['manifest.json', 'en-pt/0.1.0/search-en.json', `en-pt/0.1.0/entries/00${result!.shard}.json`]);
    expect((await storeRecords(factory, 'meta')).map((record) => record.manifest.version)).toEqual(['0.1.0']);
    expect((await storeRecords(factory, 'searchEnglish')).map((record) => record.version)).toEqual(['0.1.0']);
    expect((await storeRecords(factory, 'entries')).map((record) => [record.version, record.shard])).toEqual([['0.1.0', result!.shard]]);
    expect(await storeRecords(factory, 'searchPortuguese')).toEqual([]);
    expect(loader.cacheProblem()).toBeNull();
  });

  it('2. the next session reads the cache and only checks the manifest', async () => {
    const server = fakeServer(await fixtureBuild());
    const first = session(server);
    const index = await first.englishIndex();
    const shard = await first.shard(1);
    await first.close();
    server.requests.length = 0;

    const second = session(server);
    expect(await second.englishIndex()).toEqual(index);
    expect(await second.shard(1)).toEqual(shard);
    expect(server.requests).toEqual(['manifest.json']);
  });

  it('loads an entry by its search result alone, without the index', async () => {
    const server = fakeServer(await fixtureBuild());
    const loader = session(server);
    const entry = await loader.entry({ entryId: 'en:book:verb', shard: 0 });
    expect(entry?.id).toBe('en:book:verb');
    expect(server.requests).toEqual(['manifest.json', 'en-pt/0.1.0/entries/000.json']);
    expect(await loader.entry({ entryId: 'en:nothing:noun', shard: 0 })).toBeNull();
    await expect(loader.shard(9)).rejects.toMatchObject({ kind: 'invalid' });
  });

  it('3. a new version replaces only the Dictionary cache, and leaves no file of the old version', async () => {
    await saveTrainerData();
    const server = fakeServer(await fixtureBuild({ version: '0.1.0' }));
    const first = session(server);
    await first.englishIndex();
    await first.portugueseIndex();
    await first.shard(0);
    await first.shard(2);
    await first.close();

    server.serve(await fixtureBuild({ version: '0.2.0' }));
    server.requests.length = 0;
    const second = session(server);
    expect(await second.version()).toBe('0.2.0');
    // Switching the manifest deleted every file of 0.1.0 in the same transaction.
    for (const store of ['searchEnglish', 'searchPortuguese', 'entries']) expect(await storeRecords(factory, store)).toEqual([]);
    expect((await storeRecords(factory, 'meta')).map((record) => record.manifest.version)).toEqual(['0.2.0']);
    // So the index comes from the network again, at its new path, and so does each entries file.
    const index = await second.englishIndex();
    expect(index.dictionaryVersion).toBe('0.2.0');
    expect((await second.shard(0)).dictionaryVersion).toBe('0.2.0');
    expect(server.requests).toEqual(['manifest.json', 'en-pt/0.2.0/search-en.json', 'en-pt/0.2.0/entries/000.json']);
    expect((await storeRecords(factory, 'entries')).map((record) => record.version)).toEqual(['0.2.0']);
    expect(await trainerData()).toEqual([{ id: 'personal-1', key: 'rely on', progress: 'learning' }]);
  });

  it('never stores a file fetched for a version that was replaced meanwhile', async () => {
    const cache = await openDictionaryCache(factory);
    const v1 = (await fixtureBuild({ version: '0.1.0' })).manifest;
    const v2 = (await fixtureBuild({ version: '0.2.0' })).manifest;
    expect(await cache.useManifest(v1 as never)).toBe(true);
    expect(await cache.useManifest(v1 as never)).toBe(false);
    await cache.useManifest(v2 as never);
    expect(await cache.writeFile({ store: 'entries', version: '0.1.0', shard: 0 }, 'a'.repeat(64), { late: true })).toBe(false);
    expect(await storeRecords(factory, 'entries')).toEqual([]);
    // A record is read back only for its own version and checksum.
    await cache.writeFile({ store: 'searchEnglish', version: '0.2.0' }, 'b'.repeat(64), { data: 1 });
    expect(await cache.readFile({ store: 'searchEnglish', version: '0.2.0' }, 'c'.repeat(64))).toBeNull();
    expect(await cache.readFile({ store: 'searchEnglish', version: '0.1.0' }, 'b'.repeat(64))).toBeNull();
    expect(await cache.readFile({ store: 'searchEnglish', version: '0.2.0' }, 'b'.repeat(64))).toEqual({ data: 1 });
    cache.close();
  });

  it('4. an entries file that breaks its contract is refused and not cached', async () => {
    const build = await rewrite(await fixtureBuild(), 'en-pt/0.1.0/entries/001.json', (shard) => ({ ...shard, entries: [{ ...shard.entries[0], senses: [] }] }), true);
    const server = fakeServer(build);
    const loader = session(server);
    const error = await rejection(loader.shard(1));
    expect(error.kind).toBe('invalid');
    expect(await storeRecords(factory, 'entries')).toEqual([]);
    // A file that disagrees with the manifest (another position) is refused too.
    const misplaced = await rewrite(await fixtureBuild(), 'en-pt/0.1.0/entries/001.json', (shard) => ({ ...shard, shard: 2 }), true);
    const other = createDictionaryLoader({ fetch: fakeServer(misplaced).fetch, openCache: async () => null });
    expect((await rejection(other.shard(1))).kind).toBe('invalid');
  });

  it('5. a file whose checksum does not match the manifest is refused and not cached', async () => {
    const tampered = await rewrite(await fixtureBuild(), 'en-pt/0.1.0/search-en.json', (index) => ({ ...index, keys: index.keys.slice(0, 2) }), false);
    const server = fakeServer(tampered);
    const loader = session(server);
    const error = await rejection(loader.englishIndex());
    expect([error.kind, error.retryable]).toEqual(['corrupt', true]);
    expect(await storeRecords(factory, 'searchEnglish')).toEqual([]);
    // Not valid JSON at all.
    const garbage = await fixtureBuild();
    garbage.files.set('manifest.json', new TextEncoder().encode('{ not json'));
    expect((await rejection(createDictionaryLoader({ fetch: fakeServer(garbage).fetch, openCache: async () => null }).manifest())).kind).toBe('corrupt');
  });

  it('refuses every file when the browser cannot check checksums', async () => {
    const loader = session(fakeServer(await fixtureBuild()), { subtle: undefined });
    expect((await rejection(loader.englishIndex())).kind).toBe('unsupported');
    expect(await storeRecords(factory, 'searchEnglish')).toEqual([]);
  });

  it('6. a network failure keeps the cached data and serves it offline', async () => {
    const server = fakeServer(await fixtureBuild());
    const first = session(server);
    const index = await first.englishIndex();
    await first.shard(0);
    await first.close();

    server.setOffline(true);
    const offline = session(server);
    expect((await offline.manifest()).origin).toBe('cache');
    expect(await offline.englishIndex()).toEqual(index);
    expect((await offline.shard(0)).shard).toBe(0);
    // A file never cached cannot be loaded offline; the error says so and nothing is removed.
    const missing = await rejection(offline.shard(2));
    expect([missing.kind, missing.retryable]).toEqual(['network', true]);
    expect((await storeRecords(factory, 'entries')).map((record) => record.shard)).toEqual([0]);
    expect(await storeRecords(factory, 'searchEnglish')).toHaveLength(1);
  });

  it('6b. a failed download does not damage the cache, and a retry succeeds', async () => {
    const server = fakeServer(await fixtureBuild());
    const loader = session(server);
    await loader.shard(0);
    server.setStatus('en-pt/0.1.0/entries/001.json', 503);
    const error = await rejection(loader.shard(1));
    expect([error.kind, error.retryable]).toEqual(['http', true]);
    server.setStatus('en-pt/0.1.0/entries/001.json', null);
    expect((await loader.shard(1)).shard).toBe(1);
    expect((await storeRecords(factory, 'entries')).map((record) => record.shard).sort()).toEqual([0, 1]);
    // A missing file is not worth retrying; neither is a manifest that cannot be reached without a cache.
    server.setStatus('en-pt/0.1.0/entries/002.json', 404);
    expect((await rejection(loader.shard(2))).retryable).toBe(false);
    server.setOffline(true);
    expect((await rejection(createDictionaryLoader({ fetch: server.fetch, openCache: async () => null }).manifest())).kind).toBe('network');
  });

  it('replaces a cached file that no longer validates', async () => {
    const server = fakeServer(await fixtureBuild());
    const first = session(server);
    await first.shard(0);
    await first.close();
    // Damage the stored copy behind the cache's back; its checksum record still matches the manifest.
    const cache = await openDictionaryCache(factory);
    const [record] = await storeRecords(factory, 'entries');
    await cache.writeFile({ store: 'entries', version: '0.1.0', shard: 0 }, record!.sha256, { broken: true });
    cache.close();

    server.requests.length = 0;
    const second = session(server);
    expect((await second.shard(0)).shard).toBe(0);
    expect(server.requests).toEqual(['manifest.json', 'en-pt/0.1.0/entries/000.json']);
    expect((await storeRecords(factory, 'entries'))[0]?.data.shard).toBe(0);
  });

  it('7. a full storage quota is reported, the data still loads, and nothing partial is kept', async () => {
    await saveTrainerData();
    class FullCache extends IndexedDbDictionaryCache {
      override async writeFile(): Promise<boolean> {
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      }
    }
    const server = fakeServer(await fixtureBuild());
    const loader = session(server, { openCache: async () => new FullCache(await openDictionaryDatabase(factory)) });
    expect((await loader.shard(0)).shard).toBe(0);
    const problem = loader.cacheProblem();
    expect(problem).toBeInstanceOf(StorageError);
    expect(problem?.kind).toBe('quota');
    expect(await storeRecords(factory, 'entries')).toEqual([]);
    expect(await trainerData()).toHaveLength(1);
    // The cache can be rebuilt from the static files once there is room.
    await loader.clearCache();
    expect(loader.cacheProblem()).toBeNull();
    expect(await storeRecords(factory, 'meta')).toEqual([]);
  });

  it('7b. no database at all (private mode): the loader runs from the network and says why', async () => {
    const server = fakeServer(await fixtureBuild());
    const loader = createDictionaryLoader({ fetch: server.fetch, openCache: () => Promise.reject(new DOMException('blocked', 'SecurityError')) });
    expect((await loader.englishIndex()).direction).toBe('en-pt');
    expect(loader.cacheProblem()?.kind).toBe('unavailable');
  });

  it('8. repeating or overlapping loads creates no duplicate requests or records', async () => {
    const server = fakeServer(await fixtureBuild());
    const loader = session(server);
    const [a, b] = await Promise.all([loader.shard(0), loader.shard(0), loader.manifest(), loader.manifest()]);
    expect(a).toBe(b);
    expect(server.requests.filter((path) => path === 'en-pt/0.1.0/entries/000.json')).toHaveLength(1);
    expect(server.requests.filter((path) => path === 'manifest.json')).toHaveLength(1);
    await loader.close();
    for (let round = 0; round < 3; round += 1) {
      const again = session(server);
      await again.shard(0);
      await again.englishIndex();
      await again.close();
    }
    expect(await storeRecords(factory, 'meta')).toHaveLength(1);
    expect(await storeRecords(factory, 'entries')).toHaveLength(1);
    expect(await storeRecords(factory, 'searchEnglish')).toHaveLength(1);
  });

  it('9. the Dictionary database can be deleted without touching the app database', async () => {
    await saveTrainerData();
    const loader = session(fakeServer(await fixtureBuild()));
    await loader.shard(0);
    await loader.close();
    expect((await factory.databases()).map((database) => database.name).sort()).toEqual([APP_DB_NAME, DICTIONARY_DB_NAME]);
    await deleteDictionaryDatabase(factory);
    expect((await factory.databases()).map((database) => database.name)).toEqual([APP_DB_NAME]);
    expect(await trainerData()).toEqual([{ id: 'personal-1', key: 'rely on', progress: 'learning' }]);
  });
});

describe('an app older than the published dictionary', () => {
  /** The same build with another manifest: what a tab opened before a deploy reads after it. */
  async function withManifest(change: (manifest: Record<string, any>) => unknown) {
    const build = await fixtureBuild({ version: '0.2.0' });
    build.files.set('manifest.json', new TextEncoder().encode(JSON.stringify(change(build.manifest))));
    return build;
  }

  it('reports a newer format as outdated, whatever else that format changed, and fetches nothing more', async () => {
    for (const change of [
      (manifest: Record<string, any>) => ({ ...manifest, schemaVersion: 2 }),
      (manifest: Record<string, any>) => ({ format: manifest.format, schemaVersion: 3, shape: 'unknown to this app' }),
    ]) {
      const server = fakeServer(await withManifest(change));
      const error = await rejection(session(server).englishIndex());
      expect([error.kind, error.retryable]).toEqual(['outdated', false]);
      expect(server.requests).toEqual(['manifest.json']);
    }
  });

  it('keeps the files already cached, and loads again once the app and the dictionary match', async () => {
    const current = await fixtureBuild();
    const server = fakeServer(current);
    const first = session(server);
    await first.shard(0);
    await first.close();
    server.serve(await withManifest((manifest) => ({ ...manifest, schemaVersion: 2 })));
    const loader = session(server);
    expect((await rejection(loader.manifest())).kind).toBe('outdated');
    expect((await storeRecords(factory, 'meta')).map((record) => record.manifest.version)).toEqual(['0.1.0']);
    expect(await storeRecords(factory, 'entries')).toHaveLength(1);
    server.serve(current);
    expect(await loader.version()).toBe('0.1.0');
  });

  it('still reports damage as damage: only a whole number above this format is a newer one', async () => {
    const cases: ((manifest: Record<string, any>) => unknown)[] = [
      (manifest) => ({ ...manifest, schemaVersion: 0 }),
      (manifest) => ({ ...manifest, schemaVersion: '2' }),
      (manifest) => ({ ...manifest, schemaVersion: 1.5 }),
      (manifest) => ({ ...manifest, schemaVersion: undefined }),
      (manifest) => ({ ...manifest, format: 'something-else', schemaVersion: 2 }),
      (manifest) => ({ ...manifest, version: 'latest' }),
      (manifest) => ({ ...manifest, unknownField: true }),
      () => null,
      () => [],
    ];
    for (const change of cases) expect((await rejection(session(fakeServer(await withManifest(change))).manifest())).kind, String(change)).toBe('invalid');
  });

  it('treats a file in another format under a manifest this app reads as invalid: the manifest speaks for its files', async () => {
    const build = await rewrite(await fixtureBuild(), 'en-pt/0.1.0/search-en.json', (index) => ({ ...index, schemaVersion: 2 }), true);
    expect((await rejection(session(fakeServer(build)).englishIndex())).kind).toBe('invalid');
  });

  it('reports a version replaced by a deploy as a missing file, not a damaged one, when the host answers with the app page', async () => {
    const server = fakeServer(await fixtureBuild());
    const page = (async (input: RequestInfo | URL) =>
      String(input).endsWith('manifest.json') ? server.fetch(input) : new Response('<!doctype html><title>App</title>', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } })) as typeof fetch;
    const error = await rejection(createDictionaryLoader({ fetch: page, openCache: async () => null }).englishIndex());
    expect([error.kind, error.retryable]).toEqual(['http', false]);
  });
});

describe('licence file', () => {
  it('is next to the manifest the loader reads', async () => {
    expect(createDictionaryLoader({ openCache: async () => null }).licenceUrl).toBe('/content/dictionary/LICENSE.txt');
    expect(createDictionaryLoader({ root: '/elsewhere/', openCache: async () => null }).licenceUrl).toBe('/elsewhere/LICENSE.txt');
  });
});

describe('licences: sources approved for internal use only', () => {
  it('10. the public loader refuses a development build and caches nothing from it', async () => {
    const build = await fixtureBuild({ cefr: 'internal' });
    expect(build.manifest.release).toBe(false);
    const server = fakeServer(build);
    const loader = session(server);
    const error = await rejection(loader.englishIndex());
    expect([error.kind, error.retryable]).toEqual(['not-publishable', false]);
    expect(server.requests).toEqual(['manifest.json']);
    expect(await storeRecords(factory, 'meta')).toEqual([]);
  });

  it('10b. a manifest calling itself a release while listing CEFR-J is refused by its contract', async () => {
    const loader = session(fakeServer(await fixtureBuild({ cefr: 'internal', release: true })));
    expect((await rejection(loader.manifest())).kind).toBe('invalid');
    expect(await storeRecords(factory, 'meta')).toEqual([]);
  });

  it('10c. even where a development build is allowed (local work), an internal CEFR layer is never fetched nor cached', async () => {
    const server = fakeServer(await fixtureBuild({ cefr: 'internal' }));
    const loader = session(server, { policy: { allowDevelopmentBuild: true } });
    expect((await loader.englishIndex()).direction).toBe('en-pt');
    expect(await loader.cefr()).toBeNull();
    expect(server.requests.some((path) => path.endsWith('cefr.json'))).toBe(false);
    expect(await storeRecords(factory, 'cefr')).toEqual([]);
    // A lexicon from an internal source cannot be split from its data: refused outright.
    const internalLexicon = session(fakeServer(await fixtureBuild({ lexicon: 'internal', release: false })), { policy: { allowDevelopmentBuild: true } });
    expect((await rejection(internalLexicon.manifest())).kind).toBe('not-publishable');
  });

  it('10d. a CEFR layer whose sources may all be redistributed loads and is cached', async () => {
    const server = fakeServer(await fixtureBuild({ cefr: 'public' }));
    const loader = session(server);
    const layer = await loader.cefr();
    expect(layer?.entries.length).toBeGreaterThan(0);
    expect(new Set(layer?.entries.flatMap((item) => item.assessments.map((assessment) => assessment.source)))).toEqual(new Set(['octanove-c1c2-1.0']));
    expect(await storeRecords(factory, 'cefr')).toHaveLength(1);
    // No CEFR layer at all: null, nothing fetched.
    const none = fakeServer(await fixtureBuild({ cefr: 'none' }));
    expect(await createDictionaryLoader({ fetch: none.fetch, openCache: async () => null }).cefr()).toBeNull();
    expect(none.requests).toEqual(['manifest.json']);
  });
});

describe('persistent storage', () => {
  it('asks the browser when it can, and never assumes it was granted', async () => {
    const granted = { persisted: async () => false, persist: async () => true } as unknown as StorageManager;
    const refused = { persisted: async () => false, persist: async () => false } as unknown as StorageManager;
    const already = { persisted: async () => true, persist: async () => true } as unknown as StorageManager;
    const failing = { persisted: async () => false, persist: async () => Promise.reject(new Error('denied')) } as unknown as StorageManager;
    expect(await requestPersistentStorage(granted)).toBe('persisted');
    expect(await requestPersistentStorage(refused)).toBe('not-persisted');
    expect(await requestPersistentStorage(already)).toBe('persisted');
    expect(await requestPersistentStorage(failing)).toBe('not-persisted');
    expect(await requestPersistentStorage({} as StorageManager)).toBe('unsupported');
    const loader = createDictionaryLoader({ fetch: fakeServer(await fixtureBuild()).fetch, openCache: async () => null, storage: refused });
    expect(await loader.persist()).toBe('not-persisted');
  });
});
