import type { DictionaryEnglishIndex, DictionaryIndexEntry, DictionaryPortugueseIndex, SearchMatchKind, TranslationVariety } from '../contracts/dictionary.js';

/*
 * Dictionary search: normalisation, prefix lookup and ranking, all pure.
 *
 * The pipeline builds the index keys and must apply exactly these steps
 * (docs/DICTIONARY.md, "Search keys"); the character classes are spelled out
 * so the Python side can copy them rather than rely on each language's idea
 * of white space or case.
 *
 * `normalizeSearchText`, in this order:
 * 1. Unicode NFC.
 * 2. Apostrophe look-alikes (’ ‘ ʼ ʻ ` ´ ′) become '.
 * 3. The hyphen characters U+2010 and U+2011 become "-". Hyphens are kept:
 *    "well-known" and "well known" are different keys, and so are "lembrar"
 *    and "lembrar-se" (a reflexive verb can mean something else; nothing here
 *    strips "-se").
 * 4. Every run of Unicode White_Space becomes one space; the ends are trimmed.
 * 5. Lower case.
 * `searchKey` then removes accents (combining marks after NFD), so "país" and
 * "pais" share a key; the original spelling still decides which comes first.
 */

const APOSTROPHES = /[\u2019\u2018\u02BC\u02BB\u0060\u00B4\u2032]/g;
const HYPHENS = /[\u2010\u2011]/g;
// The Unicode White_Space property, listed explicitly (see above).
const WHITE_SPACE = /[\u0009-\u000D\u0020\u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+/g;
const MARKS = /\p{M}/gu;

/** The steps of `normalizeSearchText` before lower case: what tells "March" from "march". */
function uniformText(value: string): string {
  return value.normalize('NFC').replace(APOSTROPHES, "'").replace(HYPHENS, '-').replace(WHITE_SPACE, ' ').trim();
}

/** Case, apostrophes, hyphen characters and spaces made uniform; accents and hyphens kept. */
export function normalizeSearchText(value: string): string {
  return uniformText(value).toLowerCase();
}

/** Removes accents and other combining marks ("ação" → "acao"). Letters without a decomposition ("ß", "ø") stay. */
export function foldAccents(value: string): string {
  return value.normalize('NFD').replace(MARKS, '').normalize('NFC');
}

/** The key the indexes are sorted by and searched with. */
export function searchKey(value: string): string {
  return foldAccents(normalizeSearchText(value));
}

type KeyRow = readonly [string, ...unknown[]];

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** First position whose key is not below `target` (keys sorted by code unit). */
function lowerBound(keys: readonly KeyRow[], target: string): number {
  let low = 0;
  let high = keys.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if ((keys[middle]![0] as string) < target) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** The rows whose key starts with `prefix`, in key order. */
export function prefixRows<Row extends KeyRow>(keys: readonly Row[], prefix: string): Row[] {
  const rows: Row[] = [];
  for (let position = lowerBound(keys, prefix); position < keys.length && keys[position]![0].startsWith(prefix); position += 1) rows.push(keys[position]!);
  return rows;
}

const withoutApostrophes = (key: string) => key.replaceAll("'", '');

const apostropheRows = new WeakMap<readonly KeyRow[], readonly (readonly [string, KeyRow])[]>();

/**
 * The keys that have an apostrophe, under the same key without it and sorted by that ("dont" → the row of "don't").
 * Worked out once per index, in memory: the published keys stay as they are, and few of them have an apostrophe.
 */
function rowsWithoutApostrophes<Row extends KeyRow>(keys: readonly Row[]): readonly (readonly [string, Row])[] {
  let rows = apostropheRows.get(keys);
  if (!rows) {
    rows = keys
      .filter(([key]) => key.includes("'"))
      .map((row): readonly [string, KeyRow] => [withoutApostrophes(row[0]), row])
      .filter(([key]) => key !== '')
      .sort((a, b) => byText(a[0], b[0]) || byText(a[1][0], b[1][0]));
    apostropheRows.set(keys, rows);
  }
  return rows as readonly (readonly [string, Row])[];
}

/**
 * How well a key answers the query, best first:
 * 0. the same spelling, accents included;
 * 1. the same key (accents aside);
 * 2. the same key, apostrophes aside ("dont" for "don't"): after every word that is written as typed;
 * 3. a longer key that starts with the query;
 * 4. the same, apostrophes aside.
 */
type Closeness = 0 | 1 | 2 | 3 | 4;

interface Query {
  /** As typed, with uniform spaces and apostrophes. */
  readonly typed: string;
  readonly text: string;
  readonly key: string;
}

function toQuery(value: string): Query {
  const typed = uniformText(value);
  const text = typed.toLowerCase();
  return { typed, text, key: foldAccents(text) };
}

/** Every row the query reaches, with how closely; a query with an apostrophe is taken at its word. */
function* matchingRows<Row extends KeyRow>(keys: readonly Row[], query: Query): Generator<readonly [Row, Exclude<Closeness, 0>]> {
  for (const row of prefixRows(keys, query.key)) yield [row, row[0] === query.key ? 1 : 3];
  if (query.key.includes("'")) return;
  for (const [key, row] of prefixRows(rowsWithoutApostrophes(keys), query.key)) yield [row, key === query.key ? 2 : 4];
}

/** A row with the query's own key is closer when its spelling is the one typed ("país", not "pais"). */
const closeness = (found: Exclude<Closeness, 0>, query: Query, spelling: string | null): Closeness =>
  found === 1 && spelling !== null && normalizeSearchText(spelling) === query.text ? 0 : found;

const MATCH_ORDER: Record<SearchMatchKind, number> = { lemma: 0, variant: 1, form: 2 };
const VARIETY_ORDER: Record<TranslationVariety, number> = { 'pt-PT': 0, unmarked: 1 };

/** The more widely translated first; an index without the number (0.1.4) leaves it to the next rule. */
const byBreadth = (a: number | null, b: number | null) => (b ?? 0) - (a ?? 0);

interface ResultBase {
  readonly entryId: string;
  readonly lemma: string;
  readonly partOfSpeech: DictionaryIndexEntry[2];
  readonly kind: DictionaryIndexEntry[3];
  /** The entries file that holds the entry. */
  readonly shard: number;
  /** How many languages Wiktionary translates the entry into (see `dictionaryIndexEntrySchema`); null when the index has no such number. */
  readonly breadth: number | null;
  /** The query is the whole key (accents and apostrophes aside), not only its beginning. */
  readonly exact: boolean;
}

export interface EnglishSearchResult extends ResultBase {
  readonly match: SearchMatchKind;
  /** The key that matched (a lemma, variant or inflected form). */
  readonly key: string;
}

export interface PortugueseSearchResult extends ResultBase {
  /** The senses the translation is tied to; empty when the source could not tie it to a sense (gloss groups only). */
  readonly senseIds: readonly string[];
  /** The Portuguese translation as written. */
  readonly translation: string;
  readonly variety: TranslationVariety;
}

function base(row: DictionaryIndexEntry, exact: boolean): ResultBase {
  const [entryId, lemma, partOfSpeech, kind, shard, breadth] = row;
  return { entryId, lemma, partOfSpeech, kind, shard, breadth, exact };
}

export interface SearchOptions {
  /** Most results returned (default 20). */
  readonly limit?: number;
}

/**
 * English → Portuguese. Matches lemmas, variants and inflected forms by
 * prefix, one result per entry, ordered by:
 * 1. closeness (`Closeness`): as typed, then accents aside, then apostrophes aside, then longer words;
 * 2. lemma, then variant, then inflected form;
 * 3. for the same word, the capitals typed: "March" is the month, "march" the noun and the verb;
 * 4. how many languages translate the entry, so "go" is the verb before the noun;
 * 5. shorter key, then alphabetical, then id (so the order is stable).
 */
export function searchEnglish(index: DictionaryEnglishIndex, value: string, options: SearchOptions = {}): EnglishSearchResult[] {
  const query = toQuery(value);
  if (!query.key) return [];
  // Keep literal expressions such as “to be honest”. Only retry a missing
  // infinitive as an exact verb, never as a noun or unrelated prefix.
  if (/^to /i.test(query.typed)) {
    const literal = englishMatches(index, query, options);
    if (!literal.some(hit => hit.exact)) {
      const verbs = englishMatches(index, toQuery(query.typed.slice(3)), {}).filter(hit => hit.exact && hit.partOfSpeech === 'verb');
      if (verbs.length) return firstOf([...verbs, ...literal], hit => hit.entryId, options.limit);
    }
    return literal;
  }
  return englishMatches(index, query, options);
}

function englishMatches(index: DictionaryEnglishIndex, query: Query, options: SearchOptions): EnglishSearchResult[] {
  const candidates: (EnglishSearchResult & { order: Closeness; sameCase: boolean })[] = [];
  for (const [[rowKey, targets], found] of matchingRows(index.keys, query)) {
    for (const [entryIndex, match] of targets) {
      const row = index.entries[entryIndex];
      if (!row) continue;
      // Only a lemma match knows its spelling; variants and forms are matched by key.
      const order = closeness(found, query, match === 'lemma' ? row[1] : null);
      candidates.push({ ...base(row, order < 3), match, key: rowKey, order, sameCase: match === 'lemma' && uniformText(row[1]) === query.typed });
    }
  }
  candidates.sort(
    (a, b) =>
      a.order - b.order ||
      MATCH_ORDER[a.match] - MATCH_ORDER[b.match] ||
      Number(b.sameCase) - Number(a.sameCase) ||
      byBreadth(a.breadth, b.breadth) ||
      a.key.length - b.key.length ||
      byText(a.lemma, b.lemma) ||
      byText(a.entryId, b.entryId),
  );
  return firstOf(candidates, (candidate) => candidate.entryId, options.limit).map(({ order: _order, sameCase: _sameCase, ...result }) => result);
}

/**
 * Portuguese → English. Matches the published translations by prefix, one
 * result per entry (a translation repeated in several senses of one entry is
 * one result listing those senses), ordered by:
 * 1. closeness (`Closeness`), as for English;
 * 2. translations tied to a sense before those the source left on the entry;
 * 3. how many languages translate the English entry;
 * 4. shorter key, then alphabetical, then ids.
 */
export function searchPortuguese(index: DictionaryPortugueseIndex, value: string, options: SearchOptions = {}): PortugueseSearchResult[] {
  const query = toQuery(value);
  if (!query.key) return [];
  const candidates: (PortugueseSearchResult & { order: Closeness; keyLength: number })[] = [];
  for (const [[rowKey, targets], found] of matchingRows(index.keys, query)) {
    for (const [entryIndex, senseIds, translation, variety] of targets) {
      const row = index.entries[entryIndex];
      if (!row) continue;
      const order = closeness(found, query, translation);
      candidates.push({ ...base(row, order < 3), senseIds, translation, variety, order, keyLength: rowKey.length });
    }
  }
  candidates.sort(
    (a, b) =>
      a.order - b.order ||
      Number(a.senseIds.length === 0) - Number(b.senseIds.length === 0) ||
      byBreadth(a.breadth, b.breadth) ||
      a.keyLength - b.keyLength ||
      byText(a.translation, b.translation) ||
      byText(a.entryId, b.entryId) ||
      VARIETY_ORDER[a.variety] - VARIETY_ORDER[b.variety],
  );
  return firstOf(candidates, (candidate) => candidate.entryId, options.limit).map(({ order: _order, keyLength: _keyLength, ...result }) => result);
}

/** The best (first) candidate for each identity, up to `limit`. */
function firstOf<T>(sorted: readonly T[], identity: (item: T) => string, limit = 20): T[] {
  const seen = new Set<string>();
  const kept: T[] = [];
  for (const item of sorted) {
    if (kept.length >= Math.max(0, limit)) break;
    const id = identity(item);
    if (seen.has(id)) continue;
    seen.add(id);
    kept.push(item);
  }
  return kept;
}
