import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { searchEnglish } from '@ldg/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StorageError } from '@/lib/storage/indexed-db';
import { openDictionaryCache } from './data/dictionary-cache';
import { fakeServer, fixtureBuild, rewrite, storeRecords } from './data/dictionary-fixtures.test-helpers';
import { createDictionaryLoader, type DictionaryLoaderOptions } from './data/dictionary-loader';
import { DictionaryLoadError } from './data/dictionary-manifest';
import {
  RESULT_LIMIT,
  VARIETY_LABELS,
  byVariety,
  consultedSpelling,
  describeCacheProblem,
  describeLoadProblem,
  findIndexRow,
  homonyms,
  kindLabel,
  otherTranslations,
  resultSummary,
  spellingPlaces,
} from './dictionary-view';

/*
 * The page's look-up flow on the synthetic fixture build (the pipeline's 16-record sample, never the pilot):
 * index → shared search → result → the one entries file that holds it → what the page shows.
 */

let factory: IDBFactory;

beforeEach(() => {
  factory = new IDBFactory();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function session(server: ReturnType<typeof fakeServer>, options: DictionaryLoaderOptions = {}) {
  return createDictionaryLoader({ fetch: server.fetch, openCache: () => openDictionaryCache(factory), ...options });
}

/** What the page does: search the index, then open a result through its shard. */
async function lookUp(loader: ReturnType<typeof session>, query: string, position = 0) {
  const index = await loader.englishIndex();
  const results = searchEnglish(index, query, { limit: RESULT_LIMIT });
  const result = results[position];
  if (!result) throw new Error(`No result ${position} for ${query}`);
  const entry = await loader.entry({ entryId: result.entryId, shard: result.shard });
  if (!entry) throw new Error(`${result.entryId} not in shard ${result.shard}`);
  return { index, results, result, entry };
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('Expected a rejection');
    },
    (reason: unknown) => reason,
  );
}

const entryFiles = (requests: readonly string[]) => requests.filter((path) => path.includes('/entries/'));

describe('Dictionary look-up', () => {
  it('lists homonyms as separate, distinguishable results and opens one, loading only its entries file', async () => {
    const server = fakeServer(await fixtureBuild());
    const loader = session(server);
    const { results, entry, index } = await lookUp(loader, 'book', 1);
    const books = results.filter((result) => result.lemma === 'book');
    expect(books.map((result) => `${result.lemma} ${result.partOfSpeech}`)).toEqual(['book noun', 'book verb']);
    expect(entry.id).toBe('en:book:verb');
    // The index and one of the three entries files: nothing else, and never the CEFR layer.
    expect(server.requests).toEqual(['manifest.json', 'en-pt/0.1.0/search-en.json', 'en-pt/0.1.0/entries/000.json']);
    expect(homonyms(index, entry).map((row) => row.entryId)).toEqual(['en:book:noun']);
  });

  it('keeps each sense with its own translations, European Portuguese apart from unmarked ones', async () => {
    const server = fakeServer(await fixtureBuild());
    const { entry } = await lookUp(session(server), 'fact');
    expect(entry.senses.length).toBeGreaterThan(1);
    const tied = entry.senses.filter((sense) => sense.translations.length > 0).map((sense) => sense.id);
    expect(tied).toEqual(['s3']);
    expect(byVariety(entry.senses[2]!.translations)).toEqual([{ variety: 'pt-PT', items: [expect.objectContaining({ text: 'facto' })] }]);
    // The source repeats "facto" under five glosses: listed once, with those glosses, apart from the senses.
    const others = otherTranslations(entry);
    expect(others.filter((item) => item.text === 'facto')).toHaveLength(1);
    expect(others[0]!.glosses.length).toBeGreaterThan(1);
  });

  it('orders the varieties European Portuguese first and never calls unmarked translations European', async () => {
    const server = fakeServer(await fixtureBuild());
    const { entry } = await lookUp(session(server), 'breakfast');
    const groups = byVariety([...entry.senses.flatMap((sense) => sense.translations), ...entry.unassignedTranslations.flatMap((group) => group.translations)]);
    expect(groups.map((group) => group.variety)).toEqual(['pt-PT', 'unmarked']);
    expect(VARIETY_LABELS['pt-PT'].label).toBe('Português europeu');
    expect(VARIETY_LABELS.unmarked).toEqual({ label: 'Variante não indicada', lang: 'pt' });
  });

  it('reaches the main entry from another spelling and says which spelling was looked up', async () => {
    const server = fakeServer(await fixtureBuild());
    const { result, entry } = await lookUp(session(server), 'colour');
    expect([result.entryId, result.match, result.key]).toEqual(['en:color:noun', 'variant', 'colour']);
    const consulted = consultedSpelling(entry, result);
    expect(consulted).toEqual({ kind: 'variant', text: 'colour', region: null, labels: ['Commonwealth', 'Ireland'] });
    expect(spellingPlaces(consulted!)).toBe('Commonwealth, Ireland');
    // The spelling is not an entry or a sense of its own.
    expect(entry.senses.some((sense) => /spelling of/i.test(sense.definition))).toBe(false);
  });

  it('finds inflected forms and says which form it was', async () => {
    const server = fakeServer(await fixtureBuild());
    const { result, entry } = await lookUp(session(server), 'booked');
    expect([result.entryId, result.match]).toEqual(['en:book:verb', 'form']);
    expect(consultedSpelling(entry, result)).toEqual({ kind: 'form', text: 'booked', labels: expect.any(Array) });
    expect(consultedSpelling(entry, { entryId: entry.id, match: 'lemma', key: 'book' })).toBeNull();
  });

  it('finds phrasal verbs by the whole expression and by their forms', async () => {
    const server = fakeServer(await fixtureBuild());
    const loader = session(server);
    const whole = await lookUp(loader, 'look up');
    expect([whole.entry.id, kindLabel(whole.entry.kind)]).toEqual(['en:look-up:verb', 'phrasal verb']);
    const form = await lookUp(loader, 'looked up');
    expect([form.result.entryId, form.result.match]).toEqual(['en:look-up:verb', 'form']);
    expect(kindLabel('word')).toBeNull();
  });

  it('says plainly when nothing matches', async () => {
    const server = fakeServer(await fixtureBuild());
    const index = await session(server).englishIndex();
    expect(searchEnglish(index, 'qwxz')).toEqual([]);
    expect(resultSummary(' qwxz ', 0)).toBe('No results for “qwxz”.');
    expect(resultSummary('b', 1)).toBe('1 result for “b”.');
    expect(resultSummary('b', RESULT_LIMIT)).toMatch(/^First 20 results/);
  });

  it('treats an id the index does not know as not found, without loading any entries file', async () => {
    const server = fakeServer(await fixtureBuild());
    const index = await session(server).englishIndex();
    expect(findIndexRow(index, 'en:unknown:noun')).toBeNull();
    expect(findIndexRow(index, 'en:color:noun')).toEqual(expect.objectContaining({ lemma: 'color', shard: 2 }));
    expect(entryFiles(server.requests)).toEqual([]);
  });

  it('serves a second visit from the cache: only the manifest goes to the network', async () => {
    const server = fakeServer(await fixtureBuild());
    await lookUp(session(server), 'colour');
    server.requests.length = 0;
    const later = session(server);
    const { entry } = await lookUp(later, 'colour');
    expect(entry.id).toBe('en:color:noun');
    expect(server.requests).toEqual(['manifest.json']);
    expect((await storeRecords(factory, 'entries')).map((record) => record.shard)).toEqual([2]);
  });

  it('describes a failed entries file as retryable, and a retry loads it', async () => {
    const server = fakeServer(await fixtureBuild());
    const loader = session(server);
    server.setStatus('en-pt/0.1.0/entries/002.json', 503);
    const error = await rejection(lookUp(loader, 'colour'));
    expect(describeLoadProblem(error)).toEqual(expect.objectContaining({ title: 'A dictionary file couldn’t be loaded.', retryable: true }));
    server.setStatus('en-pt/0.1.0/entries/002.json', null);
    expect((await lookUp(loader, 'colour')).entry.id).toBe('en:color:noun');
  });

  it('describes an offline first visit as retryable', async () => {
    const server = fakeServer(await fixtureBuild());
    server.setOffline(true);
    const error = await rejection(session(server).englishIndex());
    expect(describeLoadProblem(error)).toEqual(expect.objectContaining({ title: 'The dictionary couldn’t be reached.', retryable: true }));
  });

  it('describes a file that fails validation as not retryable, and saves nothing', async () => {
    const build = await rewrite(await fixtureBuild(), 'en-pt/0.1.0/entries/002.json', (document) => ({ ...document, entries: [{ id: 'broken' }] }), true);
    const server = fakeServer(build);
    const error = await rejection(lookUp(session(server), 'colour'));
    expect(describeLoadProblem(error)).toEqual(expect.objectContaining({ title: 'A dictionary file failed its checks.', retryable: false }));
    expect(await storeRecords(factory, 'entries')).toEqual([]);
  });

  it('asks for a reload when the dictionary is newer than the app, and offers no retry', async () => {
    const build = await fixtureBuild();
    build.files.set('manifest.json', new TextEncoder().encode(JSON.stringify({ ...build.manifest, schemaVersion: 2 })));
    const problem = describeLoadProblem(await rejection(session(fakeServer(build)).englishIndex()));
    expect(problem).toEqual(expect.objectContaining({ title: 'This page is older than the dictionary.', retryable: false, reload: true }));
    expect(problem.detail).toMatch(/Reload the page/);
    expect(`${problem.title} ${problem.detail}`).not.toMatch(/damaged|failed/i);
  });

  it('keeps the damaged and invalid messages, without a reload', async () => {
    const build = await fixtureBuild();
    build.files.set('manifest.json', new TextEncoder().encode(JSON.stringify({ ...build.manifest, files: {} })));
    const invalid = describeLoadProblem(await rejection(session(fakeServer(build)).englishIndex()));
    expect(invalid).toEqual(expect.objectContaining({ title: 'A dictionary file failed its checks.', retryable: false, reload: false }));
    expect(invalid.detail).toContain('The dictionary manifest is damaged and was not used.');
    const tampered = await rewrite(await fixtureBuild(), 'en-pt/0.1.0/search-en.json', (index) => ({ ...index, keys: [] }), false);
    const corrupt = describeLoadProblem(await rejection(session(fakeServer(tampered)).englishIndex()));
    expect(corrupt).toEqual(expect.objectContaining({ title: 'A dictionary file arrived damaged.', retryable: true, reload: false }));
  });

  it('offers a reload when the version this page was reading is no longer on the server', async () => {
    const server = fakeServer(await fixtureBuild());
    server.setStatus('en-pt/0.1.0/search-en.json', 404);
    expect(describeLoadProblem(await rejection(session(server).englishIndex()))).toEqual(
      expect.objectContaining({ title: 'A dictionary file couldn’t be loaded.', retryable: false, reload: true }),
    );
  });

  it('reports a missing dictionary (no manifest, or the app page served in its place) as unavailable, not damaged', async () => {
    const notFound = fakeServer(await fixtureBuild());
    notFound.setStatus('manifest.json', 404);
    const missing = await rejection(session(notFound).englishIndex());
    expect(missing).toBeInstanceOf(DictionaryLoadError);
    expect([(missing as DictionaryLoadError).kind, (missing as DictionaryLoadError).retryable]).toEqual(['missing', false]);
    expect(describeLoadProblem(missing)).toEqual(expect.objectContaining({ title: 'The dictionary isn’t available yet.', retryable: false }));

    const spaFallback = (async () => new Response('<!doctype html><title>App</title>', { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } })) as typeof fetch;
    const html = await rejection(createDictionaryLoader({ fetch: spaFallback, openCache: async () => null }).englishIndex());
    expect((html as DictionaryLoadError).kind).toBe('missing');
  });

  it('never shows a development build through the public loader', async () => {
    const server = fakeServer(await fixtureBuild({ cefr: 'internal' }));
    const error = await rejection(session(server).englishIndex());
    expect(describeLoadProblem(error)).toEqual(expect.objectContaining({ title: 'This dictionary can’t be shown.', retryable: false }));
    expect(server.requests).toEqual(['manifest.json']);
  });

  it('never loads the internal CEFR layer, even for a development build in development', async () => {
    const server = fakeServer(await fixtureBuild({ cefr: 'internal' }));
    const loader = session(server, { policy: { allowDevelopmentBuild: true } });
    await lookUp(loader, 'colour');
    await lookUp(loader, 'book');
    expect(server.requests.some((path) => path.endsWith('cefr.json'))).toBe(false);
    expect(await loader.cefr()).toBeNull();
    expect(await storeRecords(factory, 'cefr')).toEqual([]);
  });

  it('refuses a development build outside the dev server, whatever the caller asks', async () => {
    vi.stubEnv('DEV', false);
    try {
      const server = fakeServer(await fixtureBuild({ cefr: 'internal' }));
      const error = await rejection(session(server, { policy: { allowDevelopmentBuild: true } }).englishIndex());
      expect((error as DictionaryLoadError).kind).toBe('not-publishable');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('explains why the dictionary is not kept on this device', () => {
    expect(describeCacheProblem(null)).toBeNull();
    expect(describeCacheProblem(new StorageError('quota'))).toMatch(/no room/);
    expect(describeCacheProblem(new StorageError('unavailable'))).toMatch(/private browsing/);
  });
});

