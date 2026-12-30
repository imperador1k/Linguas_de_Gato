import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { searchPortuguese } from '@ldg/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openDictionaryCache } from './data/dictionary-cache';
import { fakeServer, fixtureBuild, rewrite } from './data/dictionary-fixtures.test-helpers';
import { createDictionaryLoader, type DictionaryLoaderOptions } from './data/dictionary-loader';
import { DictionaryLoadError } from './data/dictionary-manifest';
import {
  DIRECTIONS,
  RESULT_LIMIT,
  backToResults,
  describeLoadProblem,
  isLookedUp,
  meaningNumbers,
  placeHref,
  portugueseMatch,
  readPlace,
  resultSummary,
  senseCountLabel,
  switchDirection,
} from './dictionary-view';

/*
 * Portuguese → English (stage 6) on the synthetic fixture build: the Portuguese index → the shared
 * `searchPortuguese` → the English entry, loaded through its one entries file → the senses the translation is
 * tied to. Never the pilot.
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

/** What the page does in this direction: search the Portuguese index, then open a result through its shard. */
async function lookUp(loader: ReturnType<typeof session>, query: string, position = 0) {
  const index = await loader.portugueseIndex();
  const results = searchPortuguese(index, query, { limit: RESULT_LIMIT });
  const result = results[position];
  if (!result) throw new Error(`No result ${position} for ${query}`);
  const entry = await loader.entry({ entryId: result.entryId, shard: result.shard });
  if (!entry) throw new Error(`${result.entryId} not in shard ${result.shard}`);
  return { index, results, result, entry, match: portugueseMatch(entry, result) };
}

describe('Portuguese → English look-up', () => {
  it('finds the English entry of a Portuguese word, loading the Portuguese index and one entries file only', async () => {
    const server = fakeServer(await fixtureBuild());
    const { result, entry } = await lookUp(session(server), 'pequeno-almoço');
    expect([result.translation, result.variety, entry.id]).toEqual(['pequeno-almoço', 'pt-PT', 'en:breakfast:noun']);
    // No English index, no other entries file, no CEFR layer.
    expect(server.requests).toEqual(['manifest.json', 'en-pt/0.1.0/search-pt.json', `en-pt/0.1.0/entries/00${result.shard}.json`]);
  });

  it('marks the one sense a translation is tied to', async () => {
    const server = fakeServer(await fixtureBuild());
    const { result, entry, match } = await lookUp(session(server), 'facto');
    expect([entry.id, result.senseIds]).toEqual(['en:fact:noun', ['s3']]);
    expect(match).toEqual({ translation: 'facto', variety: 'pt-PT', senses: [{ id: 's3', number: 3 }], inOther: true });
    expect(meaningNumbers(match!.senses)).toBe('meaning 3');
    expect(senseCountLabel(result.senseIds)).toBe('1 meaning');
  });

  it('marks every sense a translation is tied to, once each', async () => {
    // The fixture ties each translation to one sense at most: tie "facto" to two, with a valid manifest.
    const build = await rewrite(
      await fixtureBuild(),
      'en-pt/0.1.0/search-pt.json',
      (document) => ({
        ...document,
        keys: document.keys.map(([key, targets]: [string, [number, string[], string, string][]]) => [
          key,
          key === 'facto' ? targets.map(([entry, , text, variety]) => [entry, ['s1', 's3'], text, variety]) : targets,
        ]),
      }),
      true,
    );
    const server = fakeServer(build);
    const { results, match } = await lookUp(session(server), 'facto');
    expect(results.filter((result) => result.entryId === 'en:fact:noun')).toHaveLength(1);
    expect(match!.senses).toEqual([
      { id: 's1', number: 1 },
      { id: 's3', number: 3 },
    ]);
    expect(meaningNumbers(match!.senses)).toBe('meanings 1 and 3');
    expect(senseCountLabel(['s1', 's3'])).toBe('2 meanings');
  });

  it('claims no sense for a translation the source did not tie to one, and points to Other translations', async () => {
    const server = fakeServer(await fixtureBuild());
    const { result, entry, match } = await lookUp(session(server), 'cor');
    expect([entry.id, result.senseIds, result.variety]).toEqual(['en:color:noun', [], 'unmarked']);
    expect(match).toEqual({ translation: 'cor', variety: 'unmarked', senses: [], inOther: true });
    expect(senseCountLabel(result.senseIds)).toBe('Not tied to one meaning');
  });

  it('never turns a sense id the entry does not have into a claim', async () => {
    const server = fakeServer(await fixtureBuild());
    const { entry, result } = await lookUp(session(server), 'facto');
    expect(portugueseMatch(entry, { ...result, senseIds: ['s3', 's999'] })!.senses.map((sense) => sense.id)).toEqual(['s3']);
    expect(portugueseMatch(entry, { ...result, entryId: 'en:other:noun' })).toBeNull();
  });

  it('lists English homonyms as separate results, each with its own translation', async () => {
    const server = fakeServer(await fixtureBuild());
    const index = await session(server).portugueseIndex();
    const books = searchPortuguese(index, 'a', { limit: RESULT_LIMIT }).filter((result) => result.lemma === 'book');
    expect(books.map((result) => `${result.partOfSpeech}: ${result.translation}`).sort()).toEqual(['noun: álbum', 'verb: anotar']);
  });

  it('gives one result per English entry when several translations of it match', async () => {
    const server = fakeServer(await fixtureBuild());
    const index = await session(server).portugueseIndex();
    const results = searchPortuguese(index, 'livr', { limit: RESULT_LIMIT });
    expect(results.map((result) => [result.entryId, result.translation])).toEqual([['en:book:noun', 'livro']]);
    const all = searchPortuguese(index, 'l', { limit: RESULT_LIMIT });
    expect(new Set(all.map((result) => result.entryId)).size).toBe(all.length);
  });

  it('ignores accents and case, and shows the translation as written', async () => {
    const server = fakeServer(await fixtureBuild());
    const index = await session(server).portugueseIndex();
    expect(searchPortuguese(index, 'pequeno-almoco')[0]).toEqual(expect.objectContaining({ translation: 'pequeno-almoço', exact: true }));
    expect(searchPortuguese(index, 'CAFE')[0]).toEqual(expect.objectContaining({ translation: 'café', entryId: 'en:cafe:noun' }));
    expect(searchPortuguese(index, 'horario')[0]?.translation).toBe('horário');
  });

  it('says plainly when nothing matches', async () => {
    const server = fakeServer(await fixtureBuild());
    const index = await session(server).portugueseIndex();
    expect(searchPortuguese(index, 'xyzw')).toEqual([]);
    expect(resultSummary('xyzw', 0)).toBe('No results for “xyzw”.');
  });

  it('marks only the translation looked up, in its own variety', () => {
    const match = { translation: 'comboio', variety: 'pt-PT' as const, senses: [], inOther: true };
    expect(isLookedUp(match, { text: 'Comboio', variety: 'pt-PT' })).toBe(true);
    expect(isLookedUp(match, { text: 'comboio', variety: 'unmarked' })).toBe(false);
    expect(isLookedUp(match, { text: 'combóio', variety: 'pt-PT' })).toBe(false);
    expect(isLookedUp(null, { text: 'comboio', variety: 'pt-PT' })).toBe(false);
  });

  it('serves the Portuguese index from the cache on a later visit', async () => {
    const server = fakeServer(await fixtureBuild());
    await lookUp(session(server), 'facto');
    server.requests.length = 0;
    expect((await lookUp(session(server), 'facto')).entry.id).toBe('en:fact:noun');
    expect(server.requests).toEqual(['manifest.json']);
  });

  it('reports no published dictionary in this direction too', async () => {
    const server = fakeServer(await fixtureBuild());
    server.setStatus('manifest.json', 404);
    const error = await session(server)
      .portugueseIndex()
      .then(
        () => null,
        (reason: unknown) => reason,
      );
    expect(error).toBeInstanceOf(DictionaryLoadError);
    expect((error as DictionaryLoadError).kind).toBe('missing');
    expect(describeLoadProblem(error)).toEqual(expect.objectContaining({ title: 'The dictionary isn’t available yet.', retryable: false }));
    expect(server.requests).toEqual(['manifest.json']);
  });

  it('never loads the internal CEFR layer in this direction either', async () => {
    const server = fakeServer(await fixtureBuild({ cefr: 'internal' }));
    await lookUp(session(server, { policy: { allowDevelopmentBuild: true } }), 'facto');
    expect(server.requests.some((path) => path.endsWith('cefr.json'))).toBe(false);
  });
});

describe('the page’s place in the URL', () => {
  it('reads the direction, query and entry, defaulting to English → Portuguese', () => {
    expect(readPlace(new URLSearchParams('dir=pt-en&q=facto&entry=en%3Afact%3Anoun'))).toEqual({ direction: 'pt-en', query: 'facto', entryId: 'en:fact:noun' });
    // Stage-5 links have no direction; an unknown one is ignored.
    expect(readPlace(new URLSearchParams('q=colour'))).toEqual({ direction: 'en-pt', query: 'colour', entryId: null });
    expect(readPlace(new URLSearchParams('dir=fr-en&q=x')).direction).toBe('en-pt');
  });

  it('writes a link that reads back to the same place, and leaves the default direction out', () => {
    const place = { direction: 'pt-en' as const, query: 'pequeno-almoço', entryId: 'en:breakfast:noun' };
    const href = placeHref(place);
    expect(href).toBe('?dir=pt-en&q=pequeno-almo%C3%A7o&entry=en%3Abreakfast%3Anoun');
    expect(readPlace(new URLSearchParams(href.slice(1)))).toEqual(place);
    expect(placeHref({ direction: 'en-pt', query: 'colour' })).toBe('?q=colour');
  });

  it('switches direction keeping the query and closing the entry', () => {
    const place = { direction: 'en-pt' as const, query: 'cor', entryId: 'en:color:noun' };
    expect(switchDirection(place, 'pt-en')).toEqual({ direction: 'pt-en', query: 'cor', entryId: null });
    expect(DIRECTIONS['pt-en']).toEqual(expect.objectContaining({ label: 'Search Portuguese words and expressions', lang: 'pt-PT' }));
    expect(DIRECTIONS['en-pt'].label).toBe('Search English words and expressions');
  });

  it('goes back to the results of the same direction and query', () => {
    const place = { direction: 'pt-en' as const, query: 'facto', entryId: 'en:fact:noun' };
    expect(placeHref(backToResults(place))).toBe('?dir=pt-en&q=facto');
  });
});
