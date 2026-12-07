import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { NO_PACK_FILTERS, vocabularyPackSchema, type VocabularyEntry, type VocabularyPack, type VocabularyPackIndex } from '@ldg/shared';
import { describe, expect, it } from 'vitest';
import { openAppDatabase } from '@/lib/storage/app-database';
import { editPersonalWord, indexedDbVocabularyRepository, type VocabularyRepository } from '../storage/vocabulary-repository';
import { finishRound, localQuestions, refreshLibraryWords, saveAnswer, startRound, type PackSource } from './trainer-service';

/*
 * A learner trained words from Core English B1–B2 0.1.0; the app now ships a
 * later version. Their saved words must take the new text and keep every bit
 * of progress. The "old" pack is the shipped one with the 0.1.0 text of
 * "remind" put back, plus an entry that later versions no longer have.
 */
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 1, 12);
const files = import.meta.glob<unknown>('../../../../public/content/vocabulary/en/core-b1-b2.json', { eager: true, import: 'default' });
const current: VocabularyPack = vocabularyPackSchema.parse(Object.values(files)[0]);

function oldPack(): VocabularyPack {
  const pack = structuredClone(current);
  pack.version = '0.1.0';
  const remind = pack.entries.find((entry) => entry.id === 'en:remind:verb')!;
  remind.senses[0]!.translations['pt-PT'] = ['lembrar (alguém de)', 'fazer lembrar'];
  remind.senses[0]!.definition = 'to make someone remember something, or to make someone think of something similar';
  remind.senses[0]!.contexts[0]!.sentence = 'Please ___ me to buy some milk.';
  // An entry that a later version dropped.
  pack.entries.push({ ...structuredClone(remind), id: 'en:dwell:verb', lemma: 'dwell', forms: {}, senses: [{ ...structuredClone(remind.senses[0]!), translations: { 'pt-PT': ['remoer'] }, contexts: [{ id: 'dwell-v-1', sentence: "Don't ___ on the past.", answer: 'dwell', accepted: [], clue: null, difficulty: null }] }] });
  return vocabularyPackSchema.parse(pack);
}

function source(pack: VocabularyPack, calls = { index: 0, pack: 0 }): PackSource & { calls: typeof calls } {
  const index: VocabularyPackIndex = {
    format: 'linguas-de-gato-vocabulary-index',
    schemaVersion: 1,
    packs: [{ id: pack.id, version: pack.version, language: pack.language, title: pack.title, description: pack.description, demo: pack.demo, entryCount: pack.entries.length, path: 'en/core-b1-b2.json' }],
  };
  return {
    calls,
    loadIndex: async () => (calls.index++, index),
    loadPack: async () => (calls.pack++, pack),
  };
}

/** Trains one word from a pack in a spelling round: correct, or wrong. */
async function train(repository: VocabularyRepository, pack: VocabularyPack, query: string, correct: boolean, now: number) {
  const set = (await startRound(repository, { pack, filters: { ...NO_PACK_FILTERS, query }, mode: 'spelling', count: 1, collection: await repository.entries.list(), now, seed: query }))!;
  const [question] = localQuestions(set);
  await saveAnswer(repository, set.id, { kind: 'typed', questionId: question!.id, text: correct ? question!.answer : 'zzzz', hints: [], answeredAt: now }, now);
  await finishRound(repository, set.id, pack, now);
  return set;
}

const byLemma = (entries: readonly VocabularyEntry[], lemma: string) => entries.find((entry) => entry.lemma === lemma)!;

/** Everything a refresh must never change: identity, evidence, schedules, dates. */
const progressOf = (entry: VocabularyEntry) => ({
  id: entry.id,
  key: entry.key,
  review: entry.review,
  createdAt: entry.createdAt,
  senses: entry.senses.map((sense) => ({ id: sense.id, addedAt: sense.addedAt, knowledge: sense.knowledge, notes: sense.notes, ref: sense.source.kind === 'library' ? [sense.source.packId, sense.source.entryId, sense.source.senseId] : null })),
});

async function learnerWithOldWords() {
  const factory = new IDBFactory();
  const repository = indexedDbVocabularyRepository(await openAppDatabase(factory));
  const old = oldPack();
  await train(repository, old, 'remind', true, NOW);
  await train(repository, old, 'dwell', false, NOW);
  await train(repository, old, 'lend', true, NOW);
  return { factory, repository, old };
}

describe('library words follow the current pack', () => {
  it('starts from words saved with the 0.1.0 text', async () => {
    const { repository } = await learnerWithOldWords();
    const remind = byLemma(await repository.entries.list(), 'remind').senses[0]!;
    expect(remind.source).toMatchObject({ kind: 'library', packVersion: '0.1.0' });
    expect(remind.translations).toEqual(['lembrar (alguém de)', 'fazer lembrar']);
    expect(remind.knowledge?.recall?.attempts).toHaveLength(1);
  });

  it('updates the text to the current version and keeps all learning progress', async () => {
    const { repository } = await learnerWithOldWords();
    const before = await repository.entries.list();
    expect(await refreshLibraryWords(repository, source(current), NOW + DAY)).toBe(2);
    const after = await repository.entries.list();

    const remind = byLemma(after, 'remind').senses[0]!;
    expect(remind.source).toMatchObject({ packVersion: current.version, entryId: 'en:remind:verb', senseId: 's1' });
    expect(remind.translations).toEqual(['lembrar', 'fazer lembrar', 'recordar']);
    expect(remind.portugueseExplanation).toBe('lembrar, fazer lembrar, recordar');
    expect(remind.dictionaryMeaning).toBe(current.entries.find((entry) => entry.id === 'en:remind:verb')!.senses[0]!.definition);
    expect(remind.examples[0]).toBe('Please remind me to call the dentist tomorrow.');
    expect(remind.partOfSpeech).toBe('verb');
    // Progress: same records, same evidence, same review dates.
    for (const lemma of ['remind', 'lend', 'dwell']) expect(progressOf(byLemma(after, lemma))).toEqual(progressOf(byLemma(before, lemma)));
    expect(byLemma(after, 'remind').updatedAt).toBe(NOW + DAY);
  });

  it('keeps a word whose entry left the pack exactly as it was', async () => {
    const { repository } = await learnerWithOldWords();
    const before = byLemma(await repository.entries.list(), 'dwell');
    await refreshLibraryWords(repository, source(current), NOW + DAY);
    expect(byLemma(await repository.entries.list(), 'dwell')).toEqual(before);
  });

  it('never duplicates a word, also when it is trained again from the new version', async () => {
    const { repository } = await learnerWithOldWords();
    await refreshLibraryWords(repository, source(current), NOW + DAY);
    await train(repository, current, 'remind', true, NOW + 2 * DAY);
    const entries = await repository.entries.list();
    expect(entries.map((entry) => entry.lemma).sort()).toEqual(['dwell', 'lend', 'remind']);
    expect(byLemma(entries, 'remind').senses).toHaveLength(1);
    expect(byLemma(entries, 'remind').senses[0]!.knowledge?.recall?.attempts).toHaveLength(2);
  });

  it('persists after the app is closed and reopened', async () => {
    const { factory, repository } = await learnerWithOldWords();
    const before = await repository.entries.list();
    await refreshLibraryWords(repository, source(current), NOW + DAY);
    const reopened = indexedDbVocabularyRepository(await openAppDatabase(factory));
    const entries = await reopened.entries.list();
    expect(byLemma(entries, 'remind').senses[0]!.translations).toEqual(['lembrar', 'fazer lembrar', 'recordar']);
    for (const lemma of ['remind', 'lend', 'dwell']) expect(progressOf(byLemma(entries, lemma))).toEqual(progressOf(byLemma(before, lemma)));
  });

  it('is idempotent: a second run changes nothing', async () => {
    const { repository } = await learnerWithOldWords();
    await refreshLibraryWords(repository, source(current), NOW + DAY);
    const once = await repository.entries.list();
    expect(await refreshLibraryWords(repository, source(current), NOW + 2 * DAY)).toBe(0);
    expect(await repository.entries.list()).toEqual(once);
  });

  it('loads no pack once every word is current', async () => {
    const { repository } = await learnerWithOldWords();
    // "dwell" left the pack, so it stays on 0.1.0 (its text did not come from 1.0.0) and the pack is read again to check it.
    const dwell = byLemma(await repository.entries.list(), 'dwell');
    await repository.entries.delete(dwell.id);
    await refreshLibraryWords(repository, source(current), NOW + DAY);
    const calls = { index: 0, pack: 0 };
    expect(await refreshLibraryWords(repository, source(current, calls), NOW + 2 * DAY)).toBe(0);
    expect(calls).toEqual({ index: 1, pack: 0 });
  });

  it('keeps answers the learner personalised, and still updates the pack text', async () => {
    const { repository } = await learnerWithOldWords();
    const entry = byLemma(await repository.entries.list(), 'remind');
    const sense = entry.senses[0]!;
    await editPersonalWord(repository, entry.id, sense.id, { expression: 'remind', translations: ['relembrar'], partOfSpeech: 'verb', example: '', alternatives: [], forms: ['reminds', 'reminded'], notes: 'remind someone OF / TO' }, NOW);
    await refreshLibraryWords(repository, source(current), NOW + DAY);
    const refreshed = byLemma(await repository.entries.list(), 'remind').senses[0]!;
    expect(refreshed).toMatchObject({ translations: ['relembrar'], forms: ['reminds', 'reminded'], notes: 'remind someone OF / TO', personalised: true });
    expect(refreshed.source).toMatchObject({ packVersion: current.version });
    expect(refreshed.examples[0]).toBe('Please remind me to call the dentist tomorrow.');
  });

  it('recognises edits made before the personalised marker existed', async () => {
    const { repository } = await learnerWithOldWords();
    const entry = byLemma(await repository.entries.list(), 'remind');
    // A legacy edit: different translations, no marker.
    await repository.entries.put({ ...entry, senses: entry.senses.map((sense) => ({ ...sense, translations: ['relembrar', 'lembrar'] })) });
    await refreshLibraryWords(repository, source(current), NOW + DAY);
    const refreshed = byLemma(await repository.entries.list(), 'remind').senses[0]!;
    expect(refreshed.translations).toEqual(['relembrar', 'lembrar']);
    expect(refreshed.personalised).toBe(true);
    expect(refreshed.portugueseExplanation).toBe('lembrar, fazer lembrar, recordar');
  });

  it('does not change a round in progress: its questions keep their text, and finishing it keeps the new text', async () => {
    const { repository, old } = await learnerWithOldWords();
    // A collection-independent pack round started on 0.1.0, answered after the update.
    const set = (await startRound(repository, { pack: old, filters: { ...NO_PACK_FILTERS, query: 'remind' }, mode: 'spelling', count: 1, collection: null, now: NOW, seed: 'x' }))!;
    await refreshLibraryWords(repository, source(current), NOW + DAY);
    const stored = (await repository.practiceSets.get(set.id))!;
    expect(stored.questions).toEqual(set.questions);
    expect(localQuestions(stored)[0]!.prompt).toBe('lembrar (alguém de) / fazer lembrar');
    const [question] = localQuestions(stored);
    await saveAnswer(repository, set.id, { kind: 'typed', questionId: question!.id, text: 'remind', hints: [], answeredAt: NOW + DAY }, NOW + DAY);
    await finishRound(repository, set.id, current, NOW + DAY);
    const remind = byLemma(await repository.entries.list(), 'remind').senses[0]!;
    expect(remind.translations).toEqual(['lembrar', 'fazer lembrar', 'recordar']);
    expect(remind.knowledge?.recall?.attempts).toHaveLength(2);
  });

  it('changes nothing when the pack cannot be loaded, and works on the next try', async () => {
    const { repository } = await learnerWithOldWords();
    const before = await repository.entries.list();
    const failing: PackSource = { loadIndex: source(current).loadIndex, loadPack: async () => Promise.reject(new Error('offline')) };
    await expect(refreshLibraryWords(repository, failing, NOW + DAY)).rejects.toThrow('offline');
    expect(await repository.entries.list()).toEqual(before);
    expect(await refreshLibraryWords(repository, source(current), NOW + DAY)).toBe(2);
  });
});

describe('Core English B1–B2 1.0.0 → 1.0.1 (linguistic review, batch 1)', () => {
  /** The shipped pack with the 1.0.0 text of "earn" and "college" put back. */
  function release100(): VocabularyPack {
    const pack = structuredClone(current);
    pack.version = '1.0.0';
    const earn = pack.entries.find((entry) => entry.id === 'en:earn:verb')!;
    earn.senses[0]!.translations['pt-PT'] = ['ganhar', 'receber'];
    const college = pack.entries.find((entry) => entry.id === 'en:college:noun')!;
    const general = college.senses[0]!;
    college.senses = [{
      ...general,
      translations: { 'pt-PT': ['faculdade', 'ensino superior', 'instituto'] },
      definition: 'a place where people study after secondary school, for a degree or for professional training (not a primary or secondary school)',
      accepted: [],
      contexts: [{ ...general.contexts[0]!, sentence: 'She went to ___ in Lisbon to study graphic design.' }],
    }];
    return vocabularyPackSchema.parse(pack);
  }

  it('gives saved words the reviewed text, keeps their progress and adds no sense the learner never met', async () => {
    const repository = indexedDbVocabularyRepository(await openAppDatabase(new IDBFactory()));
    const previous = release100();
    await train(repository, previous, 'earn', true, NOW);
    await train(repository, previous, 'college', false, NOW);
    const before = await repository.entries.list();
    expect(byLemma(before, 'earn').senses[0]!.translations).toEqual(['ganhar', 'receber']);

    expect(await refreshLibraryWords(repository, source(current), NOW + DAY)).toBe(2);
    const after = await repository.entries.list();
    expect(after).toHaveLength(before.length);
    for (const lemma of ['earn', 'college']) expect(progressOf(byLemma(after, lemma))).toEqual(progressOf(byLemma(before, lemma)));
    expect(byLemma(after, 'earn').senses[0]!.translations).toEqual(['ganhar dinheiro', 'receber como pagamento', 'auferir']);

    // The learner met the general sense, now the US one (s1); the new UK sense (s2) is in the library, not forced into the collection.
    const college = byLemma(after, 'college');
    expect(college.senses).toHaveLength(1);
    expect(college.senses[0]).toMatchObject({ translations: ['faculdade'], alternatives: ['university'], source: { senseId: 's1', packVersion: current.version } });
    expect(college.senses[0]!.examples).toEqual(['She plans to go to college in the US to study graphic design.']);
    expect(await refreshLibraryWords(repository, source(current), NOW + 2 * DAY)).toBe(0);
  });
});
