import type { PackEntry, PackSense, PartOfSpeech, AvailableTrainerMode, VocabularyPack, VocabularyTopic } from '../contracts/vocabulary-pack.js';
import { GAP_MARKER } from '../contracts/vocabulary-pack.js';
import {
  VOCABULARY_RECORD_VERSION,
  type LocalVocabularyQuestion,
  type ReviewRating,
  type ReviewState,
  type TrainerHint,
  type VocabularyAnswer,
  type VocabularyEntry,
  type VocabularySense,
} from '../contracts/vocabulary.js';
import type { CefrLevel } from './languages.js';
import { matchVocabularyAnswer, type AnswerLanguage, type MatchResult, type MatchSituation } from './vocabulary-answers.js';
import { initialReviewState, isDue, seededShuffle, vocabularyKey } from './vocabulary.js';

/*
 * Vocabulary Trainer logic for packs: which pack entries suit which mode,
 * filtering, a deterministic round builder, progressive hints, the rating
 * policy, and how a trained pack sense joins the collection. Since V1 the
 * rating policy is applied per sense and facet (`vocabulary-knowledge.ts`);
 * rounds on the learner's own words are built in `vocabulary-collection.ts`.
 */

// --- Mode availability ------------------------------------------------------------------------

export function senseSupports(sense: PackSense, mode: AvailableTrainerMode): boolean {
  switch (mode) {
    case 'spelling':
    case 'recognition':
      return (sense.translations['pt-PT']?.length ?? 0) > 0;
    case 'definition':
      return sense.definition !== null;
    case 'context':
      return sense.contexts.length > 0;
  }
}

export function entryModes(entry: PackEntry): AvailableTrainerMode[] {
  return (['spelling', 'context', 'definition'] as const).filter((mode) => entry.senses.some((sense) => senseSupports(sense, mode)));
}

// --- Filters --------------------------------------------------------------------------------

export interface PackFilters {
  /** A level, `unrated` for entries without CEFR metadata, or null for any. */
  readonly cefr: CefrLevel | 'unrated' | null;
  readonly topic: VocabularyTopic | null;
  readonly partOfSpeech: PartOfSpeech | null;
  readonly mode: AvailableTrainerMode | null;
  /** Matches the lemma, its forms and variants, or a Portuguese translation. */
  readonly query: string;
}

export const NO_PACK_FILTERS: PackFilters = { cefr: null, topic: null, partOfSpeech: null, mode: null, query: '' };

const fold = (value: string) => value.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().trim();

export function filterPackEntries(pack: Pick<VocabularyPack, 'entries'>, filters: PackFilters): PackEntry[] {
  const needle = fold(filters.query);
  return pack.entries.filter((entry) => {
    if (filters.cefr === 'unrated' ? entry.cefr !== null : filters.cefr !== null && entry.cefr?.level !== filters.cefr) return false;
    if (filters.topic && !entry.topics.includes(filters.topic)) return false;
    if (filters.partOfSpeech && entry.partOfSpeech !== filters.partOfSpeech) return false;
    if (filters.mode && !entry.senses.some((sense) => senseSupports(sense, filters.mode as AvailableTrainerMode))) return false;
    if (!needle) return true;
    const haystack = [entry.lemma, ...Object.values(entry.forms), ...entry.variants, ...entry.senses.flatMap((sense) => sense.translations['pt-PT'] ?? [])];
    return haystack.some((value) => fold(value).includes(needle));
  });
}

// --- Round building ---------------------------------------------------------------------------

/** The `itemId` of a local question: which pack sense it practises. */
export function packItemId(packId: string, entryId: string, senseId: string): string {
  return `${packId}/${entryId}/${senseId}`;
}

/** Review state of the collection entry a pack entry has become, if it has been trained before. */
export type ProgressLookup = (entry: PackEntry) => ReviewState | null;

/** Order of attention: 0 difficult, 1 due, 2 new (never trained), 3 the rest. */
export type TrainingPriority = 0 | 1 | 2 | 3;

export interface RoundOptions {
  readonly pack: VocabularyPack;
  readonly filters: PackFilters;
  readonly mode: AvailableTrainerMode;
  readonly count: number;
  /** Same seed, same pack and options: the same round. */
  readonly seed: string;
  readonly now: number;
  /** When given, due and difficult words come first, then new ones, then the rest. */
  readonly progress?: ProgressLookup;
  /** The same ordering from per-sense, per-facet evidence (V1); takes precedence over `progress`. */
  readonly priority?: (entry: PackEntry, sense: PackSense) => TrainingPriority;
}

/** A word is difficult when its most recent rating (review or trainer) was "again". */
export function isDifficult(state: ReviewState | null): boolean {
  return state !== null && state.history.at(-1)?.rating === 'again';
}

function priorityOf(state: ReviewState | null, now: number): TrainingPriority {
  if (state === null) return 2; // never trained: new material after what needs attention
  if (isDifficult(state)) return 0;
  if (state.dueAt <= now) return 1;
  return 3;
}

function otherForms(entry: PackEntry, answer: string, accepted: readonly string[]): string[] {
  const listed = new Set([answer, ...accepted].map((value) => value.toLowerCase()));
  const all = [entry.lemma, ...Object.values(entry.forms)];
  return [...new Set(all)].filter((form) => !listed.has(form.toLowerCase())).slice(0, 16);
}

function explanationFor(entry: PackEntry, sense: PackSense): string {
  const translations = sense.translations['pt-PT'];
  const parts = [translations ? `PT: ${translations.join(', ')}` : null, sense.definition].filter(Boolean);
  return (parts.length ? parts.join(' — ') : entry.lemma).slice(0, 500);
}

function questionFor(pack: VocabularyPack, entry: PackEntry, sense: PackSense, mode: AvailableTrainerMode, index: number, seed: string): LocalVocabularyQuestion {
  const base = {
    id: `q${index + 1}`,
    itemId: packItemId(pack.id, entry.id, sense.id),
    explanation: explanationFor(entry, sense),
    language: pack.language,
    lemma: entry.lemma,
  };
  const ref = { packId: pack.id, packVersion: pack.version, entryId: entry.id, senseId: sense.id };
  if (mode === 'recognition') {
    const translations = sense.translations['pt-PT'] ?? [];
    const example = sense.contexts[0];
    return {
      ...base,
      type: 'recognition',
      prompt: entry.lemma,
      example: example ? example.sentence.replace(GAP_MARKER, example.answer) : null,
      answer: translations[0] ?? entry.lemma,
      accepted: translations.slice(1, 13),
      forms: [],
      partOfSpeech: entry.partOfSpeech,
      ref: { ...ref, contextId: null },
    };
  }
  if (mode === 'context') {
    const order = seededShuffle(sense.contexts.length, `${seed}:${entry.id}:${sense.id}`);
    const example = sense.contexts[order[0] ?? 0] ?? sense.contexts[0];
    if (!example) throw new Error(`Sense ${entry.id}/${sense.id} has no context examples.`);
    return {
      ...base,
      type: 'context',
      prompt: example.sentence,
      clue: example.clue ?? sense.definition,
      answer: example.answer,
      accepted: example.accepted.slice(0, 12),
      forms: otherForms(entry, example.answer, example.accepted),
      ref: { ...ref, contextId: example.id },
    };
  }
  const accepted = [...entry.variants, ...sense.accepted].slice(0, 12);
  const prompt = mode === 'spelling' ? (sense.translations['pt-PT'] ?? []).join(' / ') : (sense.definition ?? '');
  return { ...base, type: mode, prompt, answer: entry.lemma, accepted, forms: otherForms(entry, entry.lemma, accepted), ref: { ...ref, contextId: null } };
}

/**
 * Builds a round locally: only entries whose data supports the mode, at most
 * one question per entry (so one question never gives away another), in a
 * seeded order, optionally putting difficult and due words first.
 */
export function buildLocalRound({ pack, filters, mode, count, seed, now, progress, priority }: RoundOptions): LocalVocabularyQuestion[] {
  const candidates = filterPackEntries(pack, filters).flatMap((entry) => {
    const senses = entry.senses.filter((sense) => senseSupports(sense, mode));
    if (senses.length === 0) return [];
    const sense = senses[seededShuffle(senses.length, `${seed}:${entry.id}`)[0] ?? 0] ?? senses[0];
    return sense ? [{ entry, sense }] : [];
  });
  const order = seededShuffle(candidates.length, seed);
  const shuffled = order.map((index) => candidates[index]).filter((candidate): candidate is (typeof candidates)[number] => candidate !== undefined);
  const rank = priority ? (candidate: (typeof candidates)[number]) => priority(candidate.entry, candidate.sense) : progress ? (candidate: (typeof candidates)[number]) => priorityOf(progress(candidate.entry), now) : null;
  const ranked = rank ? shuffled.map((candidate, position) => ({ candidate, position, priority: rank(candidate) })).sort((a, b) => a.priority - b.priority || a.position - b.position).map(({ candidate }) => candidate) : shuffled;
  return ranked.slice(0, Math.max(0, count)).map(({ entry, sense }, index) => questionFor(pack, entry, sense, mode, index, seed));
}

/** Builds a new round from questions of an earlier one (e.g. the ones that went wrong), renumbered. */
export function retryQuestions(questions: readonly LocalVocabularyQuestion[]): LocalVocabularyQuestion[] {
  return questions.map((question, index) => ({ ...question, id: `q${index + 1}` }));
}

// --- Hints ---------------------------------------------------------------------------------

const isLetter = (char: string) => /[\p{L}\p{N}]/u.test(char);

/** The next hint to offer, or null when no more can be given without giving the whole answer away. */
export function nextHint(answer: string, hints: readonly TrainerHint[]): TrainerHint | null {
  if (!hints.includes('length')) return 'length';
  if (!hints.includes('first_letter')) return 'first_letter';
  const letters = Array.from(answer).filter(isLetter).length;
  const revealed = 1 + hints.filter((hint) => hint === 'letter').length;
  return revealed < letters - 1 ? 'letter' : null;
}

/**
 * The answer as shown after hints: letters as underscores, spaces, hyphens
 * and apostrophes kept, and revealed letters from the left. Null before the
 * first hint.
 */
export function hintMask(answer: string, hints: readonly TrainerHint[]): string | null {
  if (hints.length === 0) return null;
  const reveal = (hints.includes('first_letter') ? 1 : 0) + hints.filter((hint) => hint === 'letter').length;
  let shown = 0;
  // Letters are spaced out so each blank is countable; words are separated by a wider gap.
  return answer
    .trim()
    .split(/\s+/)
    .map((part) =>
      Array.from(part)
        .map((char) => {
          if (!isLetter(char)) return char;
          shown += 1;
          return shown <= reveal ? char : '_';
        })
        .join(' '),
    )
    .join('   ');
}

// --- Evaluation and evidence ----------------------------------------------------------------

/** The language the learner answers in: Portuguese for English → Portuguese, otherwise the target language. */
export function answerLanguageOf(question: Pick<LocalVocabularyQuestion, 'type' | 'language'>): AnswerLanguage {
  return question.type === 'recognition' ? 'pt' : question.language;
}

export function matchLocalAnswer(question: LocalVocabularyQuestion, answer: VocabularyAnswer | undefined): MatchResult | null {
  if (!answer || answer.kind !== 'typed') return null;
  return matchVocabularyAnswer(answer.text, { answer: question.answer, accepted: question.accepted, forms: question.forms }, answerLanguageOf(question));
}

/** What a local question expects, for feedback that names the problem. */
export function situationOf(question: LocalVocabularyQuestion): MatchSituation {
  return { expects: question.type === 'context' ? 'context' : question.type === 'recognition' ? 'translation' : 'lemma', answer: question.answer };
}

export function hintsUsed(answer: VocabularyAnswer | undefined): number {
  return answer?.kind === 'typed' ? answer.hints.length : 0;
}

/**
 * How a trainer answer moves the existing review ladder (`scheduleReview`):
 * - correct without hints, while the word is due → "good" (one step up);
 *   correct when not due changes nothing, so repeating rounds can't race ahead;
 * - correct with hints, or almost (a typo, accents) → no change: weak evidence,
 *   the word stays where it is (and due words stay due);
 * - the right word in the wrong form → no change: the word was remembered;
 * - incorrect, or "I don't know" (an empty answer) → "again" (back to the start, due tomorrow).
 * No answer at all (null) changes nothing.
 */
export function trainerRating(result: MatchResult | null, hints: number, due: boolean): ReviewRating | null {
  if (!result) return null;
  if (result.verdict === 'incorrect' || result.verdict === 'empty') return 'again';
  if (result.verdict === 'correct' && hints === 0 && due) return 'good';
  return null;
}

// --- Adding a pack sense to the collection --------------------------------------------------

/**
 * The text a pack sense brings to the collection: meanings, examples,
 * register, CEFR and Portuguese explanation. The learner cannot edit these
 * on a library sense (`editPersonalSense` keeps them), so the current pack is
 * always their source of truth.
 */
function packOwnedFields(pack: VocabularyPack, entry: PackEntry, sense: PackSense) {
  const translations = sense.translations['pt-PT'] ?? [];
  const meaning = sense.definition ?? translations.join(', ');
  const examples = sense.contexts.map((example) => example.sentence.replace(GAP_MARKER, example.answer)).slice(0, 4);
  const source = pack.sources.find((candidate) => candidate.id === entry.cefr?.source);
  return {
    contextualMeaning: meaning.slice(0, 400),
    dictionaryMeaning: meaning.slice(0, 400),
    context: examples[0] ?? '',
    examples,
    synonyms: sense.accepted.slice(0, 8),
    register: sense.register,
    cefr: entry.cefr ? { level: entry.cefr.level, source: (source?.name ?? entry.cefr.source).slice(0, 120), certainty: entry.cefr.certainty } : null,
    portugueseExplanation: translations.length ? translations.join(', ').slice(0, 600) : null,
  } satisfies Partial<VocabularySense>;
}

/** The answer data a pack sense brings: what the learner may later change in the edit form. */
function packAnswerFields(entry: PackEntry, sense: PackSense) {
  const translations = sense.translations['pt-PT'] ?? [];
  return {
    partOfSpeech: entry.partOfSpeech,
    // V1: the pack's answer data travels with the sense, so it can be trained from the collection too.
    ...(translations.length ? { translations: translations.slice(0, 6) } : {}),
    alternatives: [...new Set([...entry.variants, ...sense.accepted])].slice(0, 6),
    forms: [...new Set(Object.values(entry.forms))].filter((form) => form.toLowerCase() !== entry.lemma.toLowerCase()).slice(0, 12),
  } satisfies Partial<VocabularySense>;
}

function senseFromPack(pack: VocabularyPack, entry: PackEntry, sense: PackSense, now: number, id: string): VocabularySense {
  return {
    id,
    ...packOwnedFields(pack, entry, sense),
    ...packAnswerFields(entry, sense),
    source: { kind: 'library', packId: pack.id, packVersion: pack.version, entryId: entry.id, senseId: sense.id },
    collocations: [],
    antonyms: [],
    patterns: [],
    cefrEstimate: null,
    addedAt: now,
    // Evidence starts empty and is filled by the round that adopts it.
    knowledge: {},
  };
}

// --- Keeping library senses in step with their pack --------------------------------------------

const sameList = (a: readonly string[] | undefined, b: readonly string[] | undefined) => (a ?? []).length === (b ?? []).length && (a ?? []).every((value, index) => value === b?.[index]);

/**
 * Whether the learner changed this library sense's answer data (translations,
 * accepted answers, forms, part of speech) in the edit form. Edits made since
 * the marker exists set `personalised`; older edits are recognised because
 * they no longer match what the sense was saved with: its translations differ
 * from its Portuguese explanation, its accepted answers from the pack's
 * synonyms and variants, or it has notes (only the edit form writes them).
 * When in doubt the learner's data wins: the cost is a missed update, never
 * a lost edit.
 */
export function isPersonalisedLibrarySense(sense: VocabularySense, packEntry: Pick<PackEntry, 'variants'> | null): boolean {
  if (sense.personalised) return true;
  if (sense.notes) return true;
  if (sense.translations && sense.translations.join(', ').slice(0, 600) !== (sense.portugueseExplanation ?? '')) return true;
  if (sense.alternatives && packEntry && !sameList(sense.alternatives, [...new Set([...packEntry.variants, ...sense.synonyms])].slice(0, 6))) return true;
  return false;
}

/**
 * A library sense brought up to the current version of its pack, matched by
 * the stable entry and sense ids. The pack's text (meanings, examples,
 * register, CEFR, Portuguese explanation, synonyms) is replaced; the answer
 * data and part of speech are replaced too unless the learner personalised
 * them. Identity, learning evidence (`knowledge`), notes and the date it was
 * added never change. Returns the sense unchanged when it is not from this
 * pack, already at this version, or no longer in the pack.
 */
export function refreshLibrarySense(sense: VocabularySense, pack: VocabularyPack): VocabularySense {
  if (sense.source.kind !== 'library' || sense.source.packId !== pack.id || sense.source.packVersion === pack.version) return sense;
  const ref = sense.source;
  const packEntry = pack.entries.find((candidate) => candidate.id === ref.entryId);
  const packSense = packEntry?.senses.find((candidate) => candidate.id === ref.senseId);
  if (!packEntry || !packSense) return sense;
  const personalised = isPersonalisedLibrarySense(sense, packEntry);
  return {
    ...sense,
    ...packOwnedFields(pack, packEntry, packSense),
    // Recorded once recognised, so the decision no longer depends on the old text it was inferred from.
    ...(personalised ? { personalised: true as const } : packAnswerFields(packEntry, packSense)),
    source: { ...ref, packVersion: pack.version },
  };
}

/**
 * The collection entries that change when their library senses are brought
 * up to the given packs (by id), with only those senses changed. Entries,
 * senses and review schedules are never added or removed, so running it again
 * changes nothing.
 */
export function refreshFromPacks(entries: readonly VocabularyEntry[], packs: readonly VocabularyPack[], now: number): VocabularyEntry[] {
  const byId = new Map(packs.map((pack) => [pack.id, pack]));
  const changed: VocabularyEntry[] = [];
  for (const entry of entries) {
    let touched = false;
    const senses = entry.senses.map((sense) => {
      const pack = sense.source.kind === 'library' ? byId.get(sense.source.packId) : undefined;
      const next = pack ? refreshLibrarySense(sense, pack) : sense;
      if (next !== sense) touched = true;
      return next;
    });
    if (touched) changed.push({ ...entry, senses, updatedAt: now });
  }
  return changed;
}

/** Pack ids whose library senses in the collection were saved from another version than the catalogue's. */
export function outdatedPackIds(entries: readonly VocabularyEntry[], catalogue: readonly { readonly id: string; readonly version: string }[]): string[] {
  const current = new Map(catalogue.map((pack) => [pack.id, pack.version]));
  const ids = new Set<string>();
  for (const entry of entries) {
    for (const sense of entry.senses) {
      if (sense.source.kind !== 'library') continue;
      const version = current.get(sense.source.packId);
      if (version !== undefined && version !== sense.source.packVersion) ids.add(sense.source.packId);
    }
  }
  return [...ids];
}

const isPackSense = (sense: VocabularySense, packId: string, entryId: string, senseId: string) =>
  sense.source.kind === 'library' && sense.source.packId === packId && sense.source.entryId === entryId && sense.source.senseId === senseId;

/**
 * The collection entry for a trained pack sense: an existing entry for the
 * same lemma gains the sense (once); otherwise a new entry is created. Same
 * collection, same review state as words saved from Reading.
 */
export function adoptPackSense(
  existing: VocabularyEntry | null,
  pack: VocabularyPack,
  entry: PackEntry,
  sense: PackSense,
  now: number,
  ids: { readonly entryId: string; readonly senseId: string },
): { entry: VocabularyEntry; outcome: 'created' | 'added_sense' | 'already_saved' } {
  const created = senseFromPack(pack, entry, sense, now, ids.senseId);
  if (!existing) {
    return {
      outcome: 'created',
      entry: {
        id: ids.entryId,
        version: VOCABULARY_RECORD_VERSION,
        language: pack.language,
        expression: entry.lemma,
        lemma: entry.lemma,
        key: vocabularyKey(entry.lemma),
        kind: entry.kind,
        senses: [created],
        review: initialReviewState(now),
        createdAt: now,
        updatedAt: now,
      },
    };
  }
  if (existing.senses.some((candidate) => isPackSense(candidate, pack.id, entry.id, sense.id)) || existing.senses.length >= 10) return { entry: existing, outcome: 'already_saved' };
  return { outcome: 'added_sense', entry: { ...existing, senses: [...existing.senses, created], updatedAt: now } };
}

/** Whether a collection entry already holds a given pack entry (any of its senses). */
export function holdsPackEntry(entry: VocabularyEntry, packId: string, packEntryId: string): boolean {
  return entry.senses.some((sense) => sense.source.kind === 'library' && sense.source.packId === packId && sense.source.entryId === packEntryId);
}

/**
 * Whether the learner saved this sense themselves (Reading, manual). Senses a
 * trainer round added from a pack are not "saved": the checked round is the
 * activity, and counting its words again would inflate Progress and Today.
 */
export function isSavedSense(sense: Pick<VocabularySense, 'source'>): boolean {
  return sense.source.kind !== 'library';
}

/**
 * When the learner saved this expression themselves, or null if only trainer
 * rounds added it. Entries without library senses keep using `createdAt`, so
 * metrics for existing data are unchanged.
 */
export function entrySavedAt(entry: Pick<VocabularyEntry, 'createdAt' | 'senses'>): number | null {
  const saved = entry.senses.filter(isSavedSense);
  if (saved.length === 0) return null;
  if (saved.length === entry.senses.length) return entry.createdAt;
  return Math.min(...saved.map((sense) => sense.addedAt));
}

/** Whether the collection entry behind a trainer question is due (new material counts as due). */
export function isDueForTrainer(entry: VocabularyEntry | null, now: number): boolean {
  return entry === null || isDue(entry, now);
}
