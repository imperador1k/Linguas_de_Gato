import { describe, expect, it } from 'vitest';
import {
  dictionaryEnglishIndexSchema,
  dictionaryPortugueseIndexSchema,
  type DictionaryEnglishIndex,
  type DictionaryIndexEntry,
  type DictionaryPortugueseIndex,
  type SearchMatchKind,
  type TranslationVariety,
} from '../contracts/dictionary.js';
import { foldAccents, normalizeSearchText, prefixRows, searchEnglish, searchKey, searchPortuguese } from './dictionary-search.js';
import vectors from './dictionary-search-vectors.json' with { type: 'json' };

/*
 * Small indexes built the way the pipeline will build them (keys from
 * `searchKey`, sorted by code unit) and checked against the contract, so the
 * contract and the search agree on what a valid index is.
 */

type Row = { entry: DictionaryIndexEntry; keys?: [string, SearchMatchKind][]; translations?: [string, string[], TranslationVariety][] };

function englishIndex(rows: Row[]): DictionaryEnglishIndex {
  const keys = new Map<string, [number, SearchMatchKind][]>();
  rows.forEach((row, index) => {
    for (const [text, match] of row.keys ?? []) keys.set(searchKey(text), [...(keys.get(searchKey(text)) ?? []), [index, match]]);
  });
  const sorted = [...keys].sort(([a], [b]) => (a < b ? -1 : 1));
  return dictionaryEnglishIndexSchema.parse({ format: 'linguas-de-gato-dictionary-search', schemaVersion: 1, dictionaryVersion: '0.1.0', direction: 'en-pt', entries: rows.map((row) => row.entry), keys: sorted });
}

function portugueseIndex(rows: Row[]): DictionaryPortugueseIndex {
  const keys = new Map<string, [number, string[], string, TranslationVariety][]>();
  rows.forEach((row, index) => {
    for (const [text, senseIds, variety] of row.translations ?? []) keys.set(searchKey(text), [...(keys.get(searchKey(text)) ?? []), [index, senseIds, text, variety]]);
  });
  const sorted = [...keys].sort(([a], [b]) => (a < b ? -1 : 1));
  return dictionaryPortugueseIndexSchema.parse({ format: 'linguas-de-gato-dictionary-search', schemaVersion: 1, dictionaryVersion: '0.1.0', direction: 'pt-en', entries: rows.map((row) => row.entry), keys: sorted });
}

const english = englishIndex([
  { entry: ['en:book:noun', 'book', 'noun', 'word', 0, 367], keys: [['book', 'lemma'], ['books', 'form']] },
  { entry: ['en:book:verb', 'book', 'verb', 'word', 0, 50], keys: [['book', 'lemma'], ['books', 'form'], ['booked', 'form'], ['booking', 'form']] },
  { entry: ['en:booking:noun', 'booking', 'noun', 'word', 0, 12], keys: [['booking', 'lemma'], ['bookings', 'form']] },
  { entry: ['en:go:verb', 'go', 'verb', 'word', 1, 222], keys: [['go', 'lemma'], ['goes', 'form'], ['went', 'form'], ['gone', 'form'], ['going', 'form']] },
  { entry: ['en:colour:noun', 'colour', 'noun', 'word', 0, 240], keys: [['colour', 'lemma'], ['colours', 'form'], ['color', 'variant'], ['colors', 'form']] },
  { entry: ['en:resume:verb', 'resume', 'verb', 'word', 2, 60], keys: [['resume', 'lemma'], ['resumed', 'form']] },
  { entry: ['en:resume:noun', 'r\u00e9sum\u00e9', 'noun', 'word', 2, 40], keys: [['r\u00e9sum\u00e9', 'lemma'], ['resume', 'variant']] },
  { entry: ['en:look:verb', 'look', 'verb', 'word', 1, 150], keys: [['look', 'lemma'], ['looked', 'form']] },
  { entry: ['en:look-up:verb', 'look up', 'verb', 'phrasal_verb', 1, null], keys: [['look up', 'lemma'], ['looked up', 'form'], ['looks up', 'form']] },
  { entry: ['en:well-known:adjective', 'well-known', 'adjective', 'word', 3, 30], keys: [['well-known', 'lemma']] },
  { entry: ['en:o-clock:adverb', "o'clock", 'adverb', 'word', 1, 25], keys: [["o'clock", 'lemma']] },
]);

const portuguese = portugueseIndex([
  { entry: ['en:book:verb', 'book', 'verb', 'word', 0, 50], translations: [['reservar', ['s1'], 'pt-PT'], ['reservar lugar', ['s1'], 'unmarked'], ['marcar', ['s1'], 'unmarked']] },
  { entry: ['en:book:noun', 'book', 'noun', 'word', 0, 367], translations: [['livro', ['s1'], 'pt-PT']] },
  { entry: ['en:remind:verb', 'remind', 'verb', 'word', 2, 45], translations: [['lembrar', ['s1'], 'pt-PT']] },
  { entry: ['en:remember:verb', 'remember', 'verb', 'word', 2, 110], translations: [['lembrar-se', ['s1'], 'pt-PT'], ['recordar', ['s1'], 'pt-PT']] },
  { entry: ['en:country:noun', 'country', 'noun', 'word', 0, 210], translations: [['pa\u00eds', ['s1'], 'pt-PT']] },
  { entry: ['en:parents:noun', 'parents', 'noun', 'word', 2, 90], translations: [['pais', ['s1'], 'pt-PT']] },
  { entry: ['en:look-up:verb', 'look up', 'verb', 'phrasal_verb', 1, null], translations: [['consultar', ['s2'], 'unmarked']] },
  { entry: ['en:consult:verb', 'consult', 'verb', 'word', 0, 30], translations: [['consultar', [], 'pt-PT']] },
  // In the shape of "fact" (noun) in pilot 01: "facto" in two senses and in the gloss groups is one target.
  { entry: ['en:fact:noun', 'fact', 'noun', 'word', 0, 80], translations: [['facto', ['s1', 's3'], 'unmarked'], ['facto', [], 'pt-PT']] },
]);

const ids = (results: readonly { entryId: string }[]) => results.map((result) => result.entryId);

describe('normalisation', () => {
  it('ignores case and makes spaces uniform, including tabs, line breaks and no-break spaces', () => {
    expect(normalizeSearchText('  Look   UP ')).toBe('look up');
    for (const spaced of ['look\tup', 'look\nup', 'look\u00a0up', 'look\u202fup', 'look\u2003up', 'look \u3000 up']) expect(normalizeSearchText(spaced)).toBe('look up');
  });

  it('turns apostrophe look-alikes into one apostrophe', () => {
    for (const written of ['don\u2019t', 'don\u2018t', 'don\u02bct', 'don\u02bbt', 'don`t', 'don\u00b4t', 'don\u2032t', "don't"]) expect(normalizeSearchText(written)).toBe("don't");
  });

  it('keeps hyphens (only unifying the hyphen characters), so spellings stay distinct', () => {
    expect(normalizeSearchText('Well-Known')).toBe('well-known');
    expect(normalizeSearchText('well\u2010known')).toBe('well-known');
    expect(normalizeSearchText('well\u2011known')).toBe('well-known');
    expect(searchKey('well known')).not.toBe(searchKey('well-known'));
    // An en dash is punctuation, not a hyphen.
    expect(normalizeSearchText('A\u2013B')).toBe('a\u2013b');
  });

  it('keeps accents in the text and removes them only from the key', () => {
    expect(normalizeSearchText('Pa\u00eds')).toBe('pa\u00eds');
    expect(searchKey('Pa\u00eds')).toBe('pais');
    expect(searchKey('A\u00e7\u00e3o')).toBe('acao');
    expect(searchKey('na\u00efve')).toBe('naive');
    expect(foldAccents('\u00c9cole')).toBe('Ecole');
    // Letters without a decomposition are left as they are.
    expect(searchKey('Stra\u00dfe')).toBe('stra\u00dfe');
    // Composed and decomposed spellings give the same key and text.
    expect(normalizeSearchText('cafe\u0301')).toBe(normalizeSearchText('caf\u00e9'));
    expect(searchKey('cafe\u0301')).toBe('cafe');
  });

  it('never strips the Portuguese reflexive -se', () => {
    expect(searchKey('Lembrar-se')).toBe('lembrar-se');
    expect(searchKey('lembrar\u2011se')).toBe('lembrar-se');
    expect(searchKey('lembrar-se')).not.toBe(searchKey('lembrar'));
    expect(searchKey('esquecer-se de')).toBe('esquecer-se de');
  });
});

describe('shared vectors (also run by the Python pipeline tests)', () => {
  it('gives the expected text and key for every case', () => {
    for (const [input, text, key] of vectors.cases) {
      expect([normalizeSearchText(input!), searchKey(input!)], JSON.stringify(input)).toEqual([text, key]);
    }
  });

  it('orders keys by UTF-16 code unit, as the indexes are sorted', () => {
    expect([...vectors.order].reverse().sort()).toEqual(vectors.order);
    expect(vectors.order.every((key, index) => index === 0 || vectors.order[index - 1]! < key)).toBe(true);
  });
});

describe('prefix lookup', () => {
  it('returns every key that starts with the prefix, in order, and nothing else', () => {
    expect(prefixRows(english.keys, 'boo').map(([key]) => key)).toEqual(['book', 'booked', 'booking', 'bookings', 'books']);
    expect(prefixRows(english.keys, 'look').map(([key]) => key)).toEqual(['look', 'look up', 'looked', 'looked up', 'looks up']);
    expect(prefixRows(english.keys, 'zzz')).toEqual([]);
    expect(prefixRows(english.keys, '')).toHaveLength(english.keys.length);
  });
});

describe('English \u2192 Portuguese search', () => {
  it('finds entries by prefix, one result per entry, lemmas first and then the more widely translated', () => {
    expect(ids(searchEnglish(english, 'boo'))).toEqual(['en:book:noun', 'en:book:verb', 'en:booking:noun']);
    expect(searchEnglish(english, 'boo').every((result) => result.match === 'lemma' && !result.exact)).toBe(true);
  });

  it('puts exact matches first, a lemma before an inflected form that matches exactly', () => {
    expect(ids(searchEnglish(english, 'book'))).toEqual(['en:book:noun', 'en:book:verb', 'en:booking:noun']);
    const booking = searchEnglish(english, 'booking');
    expect(booking.map((result) => [result.entryId, result.match, result.exact])).toEqual([
      ['en:booking:noun', 'lemma', true],
      ['en:book:verb', 'form', true],
    ]);
  });

  it('finds lemmas through inflected forms and spelling variants', () => {
    expect(searchEnglish(english, 'went')).toEqual([{ entryId: 'en:go:verb', lemma: 'go', partOfSpeech: 'verb', kind: 'word', shard: 1, breadth: 222, exact: true, match: 'form', key: 'went' }]);
    expect(searchEnglish(english, 'Color').map((result) => [result.entryId, result.match, result.exact])).toEqual([['en:colour:noun', 'variant', true]]);
    // A prefix of both the lemma and the variant keeps the better (lemma) match.
    expect(searchEnglish(english, 'colo').map((result) => [result.entryId, result.match])).toEqual([['en:colour:noun', 'lemma']]);
  });

  it('searches without accents but ranks the spelling the learner typed first, showing the original spelling', () => {
    expect(searchEnglish(english, 'resume').map((result) => [result.lemma, result.match, result.exact])).toEqual([
      ['resume', 'lemma', true],
      // "résumé" also has the key "resume" as its lemma (accents aside), which beats its variant.
      ['r\u00e9sum\u00e9', 'lemma', true],
    ]);
    expect(searchEnglish(english, 'R\u00c9SUM\u00c9').map((result) => result.lemma)).toEqual(['r\u00e9sum\u00e9', 'resume']);
  });

  it('handles expressions with spaces, hyphens and apostrophes', () => {
    expect(ids(searchEnglish(english, 'look  UP'))).toEqual(['en:look-up:verb']);
    expect(ids(searchEnglish(english, 'look u'))).toEqual(['en:look-up:verb']);
    // Exact "look" first, then the completions.
    expect(ids(searchEnglish(english, 'look'))).toEqual(['en:look:verb', 'en:look-up:verb']);
    expect(ids(searchEnglish(english, 'looked up'))).toEqual(['en:look-up:verb']);
    expect(ids(searchEnglish(english, 'well\u2011known'))).toEqual(['en:well-known:adjective']);
    expect(searchEnglish(english, 'well known')).toEqual([]);
    expect(ids(searchEnglish(english, 'o\u2019clock'))).toEqual(['en:o-clock:adverb']);
  });

  it('returns nothing for an empty query and respects the limit', () => {
    expect(searchEnglish(english, '   ')).toEqual([]);
    expect(ids(searchEnglish(english, 'b', { limit: 1 }))).toEqual(['en:book:noun']);
    expect(searchEnglish(english, 'b', { limit: 0 })).toEqual([]);
  });
});

describe('words typed without their apostrophe', () => {
  const contractions = englishIndex([
    { entry: ['en:be:verb', 'be', 'verb', 'word', 0, 218], keys: [['be', 'lemma'], ['were', 'form']] },
    { entry: ['en:don:noun', 'don', 'noun', 'word', 0, 9], keys: [['don', 'lemma']] },
    { entry: ['en:don-t:verb', "don't", 'verb', 'word', 0, 3], keys: [["don't", 'lemma']] },
    { entry: ['en:donor:noun', 'donor', 'noun', 'word', 0, 30], keys: [['donor', 'lemma']] },
    { entry: ['en:its:determiner', 'its', 'determiner', 'word', 0, 60], keys: [['its', 'lemma']] },
    { entry: ['en:it-s:abbreviation', "it's", 'abbreviation', 'word', 0, 8], keys: [["it's", 'lemma']] },
    { entry: ['en:o-clock:adverb', "o'clock", 'adverb', 'word', 1, 25], keys: [["o'clock", 'lemma']] },
    { entry: ['en:we-re:abbreviation', "we're", 'abbreviation', 'word', 0, 4], keys: [["we're", 'lemma']] },
    { entry: ['en:werewolf:noun', 'werewolf', 'noun', 'word', 0, 70], keys: [['werewolf', 'lemma']] },
    { entry: ['en:you:pronoun', 'you', 'pronoun', 'word', 0, 315], keys: [['you', 'lemma'], ["y'all's", 'form']] },
  ]);

  it('finds the contraction, keeping its key as the index has it', () => {
    expect(searchEnglish(contractions, 'dont').map((result) => [result.entryId, result.key, result.exact])).toEqual([['en:don-t:verb', "don't", true]]);
    expect(ids(searchEnglish(contractions, 'Dont'))).toEqual(['en:don-t:verb']);
    expect(ids(searchEnglish(contractions, 'oclock'))).toEqual(['en:o-clock:adverb']);
    expect(searchEnglish(contractions, 'yalls').map((result) => [result.entryId, result.match, result.key])).toEqual([['en:you:pronoun', 'form', "y'all's"]]);
  });

  it('never puts it before the word that was typed, even when that is only an inflected form', () => {
    expect(ids(searchEnglish(contractions, 'its'))).toEqual(['en:its:determiner', 'en:it-s:abbreviation']);
    expect(ids(searchEnglish(contractions, 'were'))).toEqual(['en:be:verb', 'en:we-re:abbreviation', 'en:werewolf:noun']);
  });

  it('completes it too, after the words that really start with the query', () => {
    expect(ids(searchEnglish(contractions, 'ocl'))).toEqual(['en:o-clock:adverb']);
    expect(ids(searchEnglish(contractions, 'don'))).toEqual(['en:don:noun', 'en:donor:noun', 'en:don-t:verb']);
  });

  it('takes an apostrophe that was typed at its word', () => {
    expect(ids(searchEnglish(contractions, "it's"))).toEqual(['en:it-s:abbreviation']);
    expect(searchEnglish(contractions, "d'ont")).toEqual([]);
  });

  it('works for Portuguese too', () => {
    const index = portugueseIndex([{ entry: ['en:glass-of-water:noun', 'glass of water', 'noun', 'word', 0, 5], translations: [["copo d'\u00e1gua", ['s1'], 'unmarked']] }]);
    expect(searchPortuguese(index, 'copo dagua').map((result) => [result.translation, result.exact])).toEqual([["copo d'\u00e1gua", true]]);
  });
});

describe('words that differ only by a capital', () => {
  const march = englishIndex([
    { entry: ['en:march:noun', 'march', 'noun', 'word', 0, 60], keys: [['march', 'lemma']] },
    { entry: ['en:march:verb', 'march', 'verb', 'word', 0, 38], keys: [['march', 'lemma'], ['marches', 'form']] },
    { entry: ['en:march:noun:2', 'March', 'noun', 'word', 0, 210], keys: [['March', 'lemma'], ['Marches', 'form']] },
    { entry: ['en:may:noun:2', 'May', 'noun', 'word', 0, 206], keys: [['May', 'lemma']] },
    { entry: ['en:may:verb', 'may', 'verb', 'word', 0, 50], keys: [['may', 'lemma']] },
  ]);

  it('puts the spelling that was typed first: the month for "March", the verb for "may"', () => {
    expect(ids(searchEnglish(march, 'March'))).toEqual(['en:march:noun:2', 'en:march:noun', 'en:march:verb']);
    expect(ids(searchEnglish(march, 'march'))).toEqual(['en:march:noun', 'en:march:verb', 'en:march:noun:2']);
    expect(ids(searchEnglish(march, 'May'))).toEqual(['en:may:noun:2', 'en:may:verb']);
    expect(ids(searchEnglish(march, 'may'))).toEqual(['en:may:verb', 'en:may:noun:2']);
  });

  it('falls back to how widely each is translated when the capitals match neither, or only a beginning was typed', () => {
    expect(ids(searchEnglish(march, 'MARCH'))).toEqual(['en:march:noun:2', 'en:march:noun', 'en:march:verb']);
    expect(ids(searchEnglish(march, 'Marc'))[0]).toBe('en:march:noun:2');
    expect(ids(searchEnglish(march, 'marc'))[0]).toBe('en:march:noun:2');
  });
});

describe('order of the parts of speech of one word', () => {
  it('puts the most widely translated one first, and an index without that number (0.1.4) still works', () => {
    const go = (noun: number | null, verb: number | null) =>
      englishIndex([
        { entry: ['en:go:noun', 'go', 'noun', 'word', 0, noun], keys: [['go', 'lemma']] },
        { entry: ['en:go:verb', 'go', 'verb', 'word', 0, verb], keys: [['go', 'lemma']] },
      ]);
    expect(ids(searchEnglish(go(52, 222), 'go'))).toEqual(['en:go:verb', 'en:go:noun']);
    expect(ids(searchEnglish(go(0, 222), 'go'))).toEqual(['en:go:verb', 'en:go:noun']);
    expect(ids(searchEnglish(go(null, null), 'go'))).toEqual(['en:go:noun', 'en:go:verb']);
  });
});

describe('Portuguese \u2192 English search', () => {
  it('points at the sense, keeping the translation as written and its variety', () => {
    expect(searchPortuguese(portuguese, 'marcar')).toEqual([
      { entryId: 'en:book:verb', lemma: 'book', partOfSpeech: 'verb', kind: 'word', shard: 0, breadth: 50, exact: true, senseIds: ['s1'], translation: 'marcar', variety: 'unmarked' },
    ]);
  });

  it('gives one result per entry, through its best translation', () => {
    expect(searchPortuguese(portuguese, 'reserv').map((result) => [result.entryId, result.senseIds, result.translation])).toEqual([['en:book:verb', ['s1'], 'reservar']]);
  });

  it('lists a translation repeated in several senses of one entry once, with its senses', () => {
    expect(searchPortuguese(portuguese, 'facto').map((result) => [result.entryId, result.senseIds, result.variety])).toEqual([['en:fact:noun', ['s1', 's3'], 'unmarked']]);
  });

  it('refuses an index that lists an entry twice for one translation, or unordered senses', () => {
    const target = (senseIds: string[]) => [0, senseIds, 'facto', 'unmarked'];
    const index = (targets: unknown[]) => ({ ...portuguese, entries: portuguese.entries.slice(0, 1), keys: [['facto', targets]] });
    expect(dictionaryPortugueseIndexSchema.safeParse(index([target(['s1'])])).success).toBe(true);
    expect(dictionaryPortugueseIndexSchema.safeParse(index([target(['s1']), target(['s3'])])).success).toBe(false);
    expect(dictionaryPortugueseIndexSchema.safeParse(index([target(['s3', 's1'])])).success).toBe(false);
    expect(dictionaryPortugueseIndexSchema.safeParse(index([target(['s1', 's1'])])).success).toBe(false);
  });

  it('keeps lembrar and lembrar-se apart: no equivalence is invented for the reflexive', () => {
    expect(searchPortuguese(portuguese, 'lembrar').map((result) => [result.entryId, result.translation, result.exact])).toEqual([
      ['en:remind:verb', 'lembrar', true],
      ['en:remember:verb', 'lembrar-se', false],
    ]);
    expect(searchPortuguese(portuguese, 'Lembrar-se').map((result) => result.entryId)).toEqual(['en:remember:verb']);
    expect(searchPortuguese(portuguese, 'lembrar se')).toEqual([]);
  });

  it('matches with or without accents and ranks the spelling typed first', () => {
    expect(searchPortuguese(portuguese, 'pais').map((result) => [result.entryId, result.translation])).toEqual([
      ['en:parents:noun', 'pais'],
      ['en:country:noun', 'pa\u00eds'],
    ]);
    expect(searchPortuguese(portuguese, 'Pa\u00eds').map((result) => result.entryId)).toEqual(['en:country:noun', 'en:parents:noun']);
  });

  it('ranks translations tied to a sense before those the source left on the entry', () => {
    expect(searchPortuguese(portuguese, 'consultar').map((result) => [result.entryId, result.senseIds])).toEqual([
      ['en:look-up:verb', ['s2']],
      ['en:consult:verb', []],
    ]);
  });

  it('orders prefix matches by how widely the English entry is translated', () => {
    expect(searchPortuguese(portuguese, 're').map((result) => result.translation)).toEqual(['recordar', 'reservar']);
    expect(searchPortuguese(portuguese, '')).toEqual([]);
  });
});

it('accepts infinitives without removing an actual expression or returning a noun', () => {
  const index = englishIndex([
    { entry: ['en:take-off:verb', 'take off', 'verb', 'phrasal_verb', 0, 3], keys: [['take off', 'lemma']] },
    { entry: ['en:book:noun', 'book', 'noun', 'word', 0, 1], keys: [['book', 'lemma']] },
    { entry: ['en:to-be-honest:phrase', 'to be honest', 'phrase', 'expression', 0, 1], keys: [['to be honest', 'lemma']] },
  ]);
  expect(searchEnglish(index, 'To take off')[0]?.lemma).toBe('take off');
  expect(searchEnglish(index, 'to book')).toEqual([]);
  expect(searchEnglish(index, 'to be honest')[0]?.lemma).toBe('to be honest');
});
