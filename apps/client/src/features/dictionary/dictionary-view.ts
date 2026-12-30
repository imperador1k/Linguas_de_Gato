import {
  distinctTranslations,
  searchKey,
  type DictionaryEnglishIndex,
  type DictionaryPortugueseIndex,
  type PortugueseSearchResult,
  type DictionaryEntry,
  type DictionaryIndexEntry,
  type DictionaryManifest,
  type DictionaryRegion,
  type EnglishSearchResult,
  type TranslationVariety,
} from '@ldg/shared';
import type { StorageError } from '@/lib/storage/indexed-db';
import { DictionaryLoadError } from './data/dictionary-manifest';

/*
 * What the Dictionary page shows, worked out without React so it can be tested on the real fixture data:
 * labels, translations by variety, how a searched spelling reaches its entry, homonyms, related entries,
 * and plain-language descriptions of the loader's errors.
 */

/** Most results listed for one query; the shared search ranks them. */
export const RESULT_LIMIT = 20;

/** Senses shown before "Show all": long entries (60 senses for "go") stay readable. */
export const SENSES_SHOWN = 12;

export const REGION_LABELS: Readonly<Record<DictionaryRegion, string>> = {
  UK: 'British',
  US: 'American',
  AU: 'Australian',
  CA: 'Canadian',
  IE: 'Irish',
  NZ: 'New Zealand',
  ZA: 'South African',
  IN: 'Indian',
};

/** Each transcription once, with the accents that share it: the source lists one item for each region. */
export function pronunciationGroups(pronunciations: DictionaryEntry['pronunciations']): { readonly ipa: string; readonly accents: readonly string[] }[] {
  const groups = new Map<string, string[]>();
  for (const { ipa, region, labels = [] } of pronunciations) {
    const accents = groups.get(ipa) ?? [];
    if (region) accents.push(REGION_LABELS[region]);
    // "Northern-England", "cot-caught-merger": the source writes its tags with hyphens.
    accents.push(...labels.map((label) => label.replaceAll('-', ' ')));
    groups.set(ipa, accents);
  }
  return [...groups].map(([ipa, accents]) => ({ ipa, accents: [...new Set(accents)] }));
}

/**
 * Translation varieties, named in Portuguese because they describe Portuguese text. `unmarked` means no source
 * names a variety: it is never presented as European Portuguese.
 */
export const VARIETY_LABELS: Readonly<Record<TranslationVariety, { readonly label: string; readonly lang: string }>> = {
  'pt-PT': { label: 'Português europeu', lang: 'pt-PT' },
  unmarked: { label: 'Variante não indicada', lang: 'pt' },
};

const VARIETY_ORDER: readonly TranslationVariety[] = ['pt-PT', 'unmarked'];

export function partOfSpeechLabel(partOfSpeech: string): string {
  return partOfSpeech.replaceAll('_', ' ');
}

/** The expression kind when it says more than the part of speech ("phrasal verb", "idiom"); null for single words. */
export function kindLabel(kind: DictionaryEntry['kind']): string | null {
  return kind === 'word' ? null : kind.replaceAll('_', ' ');
}

export interface VarietyGroup<T> {
  readonly variety: TranslationVariety;
  readonly items: readonly T[];
}

/** Translations split by variety, European Portuguese first, keeping the source's order within each group. */
export function byVariety<T extends { readonly variety: TranslationVariety }>(translations: readonly T[]): VarietyGroup<T>[] {
  return VARIETY_ORDER.map((variety) => ({ variety, items: translations.filter((translation) => translation.variety === variety) })).filter((group) => group.items.length > 0);
}

export interface OtherTranslation {
  readonly text: string;
  readonly variety: TranslationVariety;
  readonly labels: readonly string[];
  /** The source's own glosses the translation was listed under (it could not be tied to one sense). */
  readonly glosses: readonly string[];
}

/**
 * Translations the source lists for the entry but not for one sense, each once, with the glosses they were listed
 * under. They are shown apart from the senses, so no definition is given a translation that may belong to another.
 */
export function otherTranslations(entry: DictionaryEntry): OtherTranslation[] {
  return distinctTranslations(entry).flatMap((translation) => {
    const glossPlaces = translation.places.filter((place) => place.kind === 'gloss');
    if (glossPlaces.length === 0) return [];
    const glosses = [...new Set(glossPlaces.map((place) => place.gloss).filter((gloss): gloss is string => gloss !== null))];
    return [{ text: translation.text, variety: translation.variety, labels: translation.labels, glosses }];
  });
}

export function hasTranslations(entry: DictionaryEntry): boolean {
  return entry.senses.some((sense) => sense.translations.length > 0) || entry.unassignedTranslations.length > 0;
}

/** How the searched text reached the entry, when it was not the lemma itself. */
export type ConsultedSpelling =
  | { readonly kind: 'variant'; readonly text: string; readonly region: DictionaryRegion | null; readonly labels: readonly string[] }
  | { readonly kind: 'form'; readonly text: string; readonly labels: readonly string[] };

/**
 * "colour" opens "color", "went" opens "go": the page says which spelling or form was looked up, so it is not taken
 * for a meaning of its own. Null when the lemma itself matched or the key is no longer on the entry.
 */
export function consultedSpelling(entry: DictionaryEntry, result: Pick<EnglishSearchResult, 'entryId' | 'match' | 'key'> | undefined): ConsultedSpelling | null {
  if (!result || result.entryId !== entry.id || result.match === 'lemma') return null;
  if (result.match === 'variant') {
    const variant = entry.variants.find((candidate) => searchKey(candidate.text) === result.key);
    return variant ? { kind: 'variant', text: variant.text, region: variant.region, labels: variant.labels } : null;
  }
  const form = entry.forms.find((candidate) => searchKey(candidate.text) === result.key);
  return form ? { kind: 'form', text: form.text, labels: form.labels } : null;
}

/** "Commonwealth, Ireland", "American": where a spelling is used, as the source says it. */
export function spellingPlaces(spelling: { readonly region?: DictionaryRegion | null; readonly labels: readonly string[] }): string | null {
  const places = [spelling.region ? REGION_LABELS[spelling.region] : null, ...spelling.labels].filter((place): place is string => Boolean(place));
  return places.length > 0 ? [...new Set(places)].join(', ') : null;
}

/** The entries table both search indexes carry (the pipeline writes one list into both): where each entry lives. */
export type IndexEntries = Pick<DictionaryEnglishIndex, 'entries'>;

export interface IndexRow {
  readonly entryId: string;
  readonly lemma: string;
  readonly partOfSpeech: string;
  readonly kind: DictionaryEntry['kind'];
  readonly shard: number;
}

function toRow([entryId, lemma, partOfSpeech, kind, shard]: DictionaryIndexEntry): IndexRow {
  return { entryId, lemma, partOfSpeech, kind, shard };
}

/** The index row of an entry: where it lives, so a link to `?entry=<id>` works without a shard in the URL. */
export function findIndexRow(index: IndexEntries, entryId: string): IndexRow | null {
  const row = index.entries.find((candidate) => candidate[0] === entryId);
  return row ? toRow(row) : null;
}

/** Other entries with the same lemma ("book" the noun and the verb), so the reader can switch between them. */
export function homonyms(index: IndexEntries, entry: Pick<DictionaryEntry, 'id' | 'lemma'>): IndexRow[] {
  const lemma = entry.lemma.toLocaleLowerCase('en');
  return index.entries.filter((row) => row[0] !== entry.id && row[1].toLocaleLowerCase('en') === lemma).map(toRow);
}

const RELATION_LABELS: Readonly<Record<DictionaryEntry['related'][number]['relation'], string>> = {
  phrasal_verb: 'Phrasal verbs',
  idiom: 'Idioms',
  derived: 'Derived words',
  see_also: 'See also',
};

export interface RelatedGroup {
  readonly label: string;
  readonly rows: readonly IndexRow[];
}

/** Related entries that this version of the dictionary holds, grouped by relation in the contract's order. */
export function relatedGroups(index: IndexEntries, entry: DictionaryEntry): RelatedGroup[] {
  const groups = new Map<string, IndexRow[]>();
  for (const { entryId, relation } of entry.related) {
    const row = findIndexRow(index, entryId);
    if (!row) continue;
    const label = RELATION_LABELS[relation];
    groups.set(label, [...(groups.get(label) ?? []), row]);
  }
  return Object.values(RELATION_LABELS).flatMap((label) => {
    const rows = groups.get(label);
    return rows ? [{ label, rows }] : [];
  });
}

/** The sources an entry was built from, as the manifest names them, for attribution. */
export function entrySources(manifest: DictionaryManifest, entry: DictionaryEntry): DictionaryManifest['sources'] {
  const ids = new Set(entry.provenance.map((provenance) => provenance.source));
  return manifest.sources.filter((source) => ids.has(source.id));
}

export function translationText(translation: { readonly text: string; readonly labels: readonly string[] }): string {
  return translation.labels.length > 0 ? `${translation.text} (${translation.labels.join(', ')})` : translation.text;
}

/** "3 results for “col”", "First 20 results for “c”", "No results for “xyz”". */
export function resultSummary(query: string, count: number): string {
  const quoted = `“${query.trim()}”`;
  if (count === 0) return `No results for ${quoted}.`;
  if (count >= RESULT_LIMIT) return `First ${RESULT_LIMIT} results for ${quoted}. Type more to narrow them.`;
  return `${count} ${count === 1 ? 'result' : 'results'} for ${quoted}.`;
}

export interface ProblemDescription {
  readonly title: string;
  readonly detail: string;
  /** Show "Try again": the loader forgets a failed load, so a retry fetches again. */
  readonly retryable: boolean;
  /** Offer a page reload: the page is older than what is published, so only a fresh one can read it. */
  readonly reload: boolean;
}

/** A loader failure in plain words. The loader's own messages are already written for the reader. */
export function describeLoadProblem(error: unknown): ProblemDescription {
  if (!(error instanceof DictionaryLoadError)) {
    return { title: 'The dictionary could not be loaded.', detail: 'Something unexpected went wrong. Try again.', retryable: true, reload: false };
  }
  switch (error.kind) {
    case 'missing':
      return { title: 'The dictionary isn’t available yet.', detail: 'No dictionary is published with this version of the app.', retryable: false, reload: false };
    case 'outdated':
      return {
        title: 'This page is older than the dictionary.',
        detail: 'The dictionary was updated after you opened the app, to a format this page can’t read. Reload the page to update the app. If this message comes back, wait a few minutes and reload again.',
        retryable: false,
        reload: true,
      };
    case 'not-publishable':
      return { title: 'This dictionary can’t be shown.', detail: `${error.message} Its data is kept out of the app until its sources may be redistributed.`, retryable: false, reload: false };
    case 'network':
      return { title: 'The dictionary couldn’t be reached.', detail: error.message, retryable: true, reload: false };
    case 'http':
      return {
        title: 'A dictionary file couldn’t be loaded.',
        detail: error.retryable ? 'The server is busy or unavailable. Try again in a moment.' : 'The server doesn’t have this file. The dictionary may have been updated since you opened the app: reload the page.',
        retryable: error.retryable,
        reload: !error.retryable,
      };
    case 'corrupt':
      return { title: 'A dictionary file arrived damaged.', detail: `${error.message} Nothing was saved.`, retryable: error.retryable, reload: false };
    case 'invalid':
      return { title: 'A dictionary file failed its checks.', detail: `${error.message} Nothing was saved.`, retryable: error.retryable, reload: false };
    case 'unsupported':
      return { title: 'This browser can’t check the dictionary files here.', detail: error.message, retryable: false, reload: false };
  }
}

/** Why the dictionary is not being kept on this device, or null when it is. */
export function describeCacheProblem(problem: StorageError | null): string | null {
  if (!problem) return null;
  switch (problem.kind) {
    case 'quota':
      return 'This device has no room to keep the dictionary, so it is downloaded again each time. Your progress is not affected.';
    case 'unavailable':
      return 'This browser isn’t letting the app keep the dictionary (private browsing or storage turned off), so it is downloaded again each time.';
    case 'blocked':
      return 'Another tab of the app is holding the dictionary’s storage. Close it to keep the dictionary on this device.';
    default:
      return 'The dictionary couldn’t be kept on this device, so it is downloaded again each time.';
  }
}

/** The two look-up directions, named as the search indexes name them. */
export type SearchDirection = DictionaryEnglishIndex['direction'] | DictionaryPortugueseIndex['direction'];

export const DIRECTIONS: Readonly<
  Record<SearchDirection, { readonly tab: string; readonly label: string; readonly placeholder: string; readonly lang: string; readonly emptyTitle: string }>
> = {
  'en-pt': {
    tab: 'English → Portuguese',
    label: 'Search English words and expressions',
    placeholder: 'Search English, e.g. break down',
    lang: 'en',
    emptyTitle: 'Look up an English word or expression.',
  },
  'pt-en': {
    tab: 'Portuguese → English',
    label: 'Search Portuguese words and expressions',
    placeholder: 'Search Portuguese, e.g. comboio',
    lang: 'pt-PT',
    emptyTitle: 'Look up a Portuguese word or expression.',
  },
};

/** The page's place, all of it in the URL so reload, back and a shared link keep it. */
export interface DictionaryPlace {
  readonly direction: SearchDirection;
  readonly query: string;
  readonly entryId: string | null;
}

/** `?dir=pt-en&q=…&entry=…`; English → Portuguese is the default and leaves `dir` out (stage-5 links stay valid). */
export function readPlace(params: URLSearchParams): DictionaryPlace {
  return { direction: params.get('dir') === 'pt-en' ? 'pt-en' : 'en-pt', query: params.get('q') ?? '', entryId: params.get('entry') };
}

export function placeParams(place: Partial<DictionaryPlace> & Pick<DictionaryPlace, 'direction'>): Record<string, string> {
  const params: Record<string, string> = {};
  if (place.direction === 'pt-en') params.dir = 'pt-en';
  if (place.query) params.q = place.query;
  if (place.entryId) params.entry = place.entryId;
  return params;
}

export function placeHref(place: Partial<DictionaryPlace> & Pick<DictionaryPlace, 'direction'>): string {
  return `?${new URLSearchParams(placeParams(place)).toString()}`;
}

/** Switching direction keeps what was typed (it may have been typed in the wrong one) and closes the entry. */
export function switchDirection(place: DictionaryPlace, direction: SearchDirection): DictionaryPlace {
  return { direction, query: place.query, entryId: null };
}

/** Back to the results: same direction and query, no entry. */
export function backToResults(place: DictionaryPlace): DictionaryPlace {
  return { ...place, entryId: null };
}

export interface MatchedSense {
  readonly id: string;
  /** Its number as the entry shows it (position in the entry, from 1). */
  readonly number: number;
}

/**
 * Where a Portuguese translation sits in the English entry it was found in: the senses the index ties it to, or none
 * when the source listed it for the word only (then it is under "Other translations", and no sense is claimed).
 */
export interface PortugueseMatch {
  readonly translation: string;
  readonly variety: TranslationVariety;
  readonly senses: readonly MatchedSense[];
  /** Also listed among the translations not tied to a sense. */
  readonly inOther: boolean;
}

const samePortuguese = (a: string, b: string) => a.toLocaleLowerCase('pt-PT') === b.toLocaleLowerCase('pt-PT');

export function portugueseMatch(entry: DictionaryEntry, result: Pick<PortugueseSearchResult, 'entryId' | 'translation' | 'variety' | 'senseIds'> | undefined): PortugueseMatch | null {
  if (!result || result.entryId !== entry.id) return null;
  // Only senses the entry really has: an id the entry does not know is never turned into a claim.
  const senses = result.senseIds.flatMap((id) => {
    const position = entry.senses.findIndex((sense) => sense.id === id);
    return position === -1 ? [] : [{ id, number: position + 1 }];
  });
  const inOther = entry.unassignedTranslations.some((group) =>
    group.translations.some((translation) => translation.variety === result.variety && samePortuguese(translation.text, result.translation)),
  );
  return { translation: result.translation, variety: result.variety, senses, inOther };
}

/** Whether a translation shown on the entry is the one looked up (same text, case aside, and same variety). */
export function isLookedUp(match: PortugueseMatch | null, translation: { readonly text: string; readonly variety: TranslationVariety }): boolean {
  return match !== null && translation.variety === match.variety && samePortuguese(translation.text, match.translation);
}

/** "meaning 3", "meanings 1, 2 and 4". */
export function meaningNumbers(senses: readonly MatchedSense[]): string {
  const numbers = senses.map((sense) => String(sense.number));
  if (numbers.length <= 1) return `meaning ${numbers[0] ?? ''}`.trim();
  return `meanings ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`;
}

/** What a Portuguese result row says about its senses, before the entry is loaded. */
export function senseCountLabel(senseIds: readonly string[]): string {
  if (senseIds.length === 0) return 'Not tied to one meaning';
  return senseIds.length === 1 ? '1 meaning' : `${senseIds.length} meanings`;
}
