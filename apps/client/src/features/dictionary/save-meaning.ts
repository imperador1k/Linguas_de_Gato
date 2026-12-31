import { initialReviewState, vocabularyEntrySchema, vocabularyKey, VOCABULARY_RECORD_VERSION,
  type DictionaryEntry, type DictionaryManifest, type DictionarySense, type VocabularySense } from '@ldg/shared';
import { VOCABULARY_BY_KEY } from '@/lib/storage/app-database';
import type { VocabularyRepository } from '../vocabulary/storage/vocabulary-repository';

export interface Meaning {
  manifest: DictionaryManifest;
  entry: DictionaryEntry;
  sense: DictionarySense;
  reading?: { textId: string; sentence: string };
}

export function translationOptions(sense: DictionarySense) {
  return [...new Set(sense.translations.map(item => item.text).filter(text => text.length <= 80))];
}

// Serialize read/merge/write across buttons and tabs on the same origin.
export async function saveMeaning(repository: VocabularyRepository, meaning: Meaning, translation = '') {
  const { entry, manifest, sense, reading } = meaning;
  const key = vocabularyKey(entry.lemma);
  async function merge() {
    const [existing] = await repository.entries.listBy(VOCABULARY_BY_KEY, key);
    if (existing?.senses.some(({ source }) => source.kind === 'dictionary' && source.dictionaryId === manifest.id &&
      source.entryId === entry.id && source.senseId === sense.id)) return { id: existing.id, duplicate: true };
    if (existing && existing.senses.length >= 10) throw new Error('You already have ten meanings for this expression. Remove one before adding another.');
    if (translation && !translationOptions(sense).includes(translation)) throw new Error('Choose a translation listed for this meaning.');
    const now = Date.now();
    const saved: VocabularySense = {
      id: crypto.randomUUID(), addedAt: now,
      source: { kind: 'dictionary', dictionaryId: manifest.id, dictionaryVersion: manifest.version, entryId: entry.id,
        senseId: sense.id, licence: manifest.licence.id, readingTextId: reading?.textId },
      dictionaryMeaning: sense.definition, contextualMeaning: sense.definition, context: reading?.sentence ?? '',
      partOfSpeech: entry.partOfSpeech, register: sense.register,
      translations: translation ? [translation] : [],
      examples: sense.examples.map(example => example.text).filter(text => text.length <= 300).slice(0, 4),
      synonyms: sense.synonyms.filter(text => text.length <= 80).slice(0, 8),
      antonyms: sense.antonyms.filter(text => text.length <= 80).slice(0, 6),
      patterns: [], collocations: [], cefrEstimate: null, portugueseExplanation: null,
    };
    const record = vocabularyEntrySchema.parse(existing ? {
      ...existing, senses: [...existing.senses, saved], updatedAt: now,
      review: { ...existing.review, dueAt: Math.min(existing.review.dueAt, now) },
    } : {
      id: crypto.randomUUID(), version: VOCABULARY_RECORD_VERSION, language: manifest.language,
      expression: entry.lemma, lemma: entry.lemma, key, kind: entry.kind, senses: [saved],
      review: initialReviewState(now), createdAt: now, updatedAt: now,
    });
    await repository.entries.put(record);
    return { id: record.id, duplicate: false };
  }
  return globalThis.navigator?.locks ? navigator.locks.request('dictionary-save', merge) : merge();
}
