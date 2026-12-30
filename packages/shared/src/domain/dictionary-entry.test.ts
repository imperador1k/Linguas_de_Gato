import { describe, expect, it } from 'vitest';
import { dictionaryEntrySchema, type DictionaryEntry } from '../contracts/dictionary.js';
import { distinctTranslations } from './dictionary-entry.js';

const provenance = { source: 'wiktionary-kaikki' };
const translation = (text: string, variety: 'pt-PT' | 'unmarked' = 'unmarked', labels: string[] = []) => ({ text, variety, labels, provenance });
const sense = (id: string, translations: ReturnType<typeof translation>[] = []) => ({
  id,
  definition: `Definition ${id}.`,
  labels: [],
  register: null,
  region: null,
  translations,
  examples: [],
  synonyms: [],
  antonyms: [],
  provenance,
});

// In the shape of "fact" (noun) in pilot 01: "facto" under five glosses of the translation table.
const fact: DictionaryEntry = dictionaryEntrySchema.parse({
  id: 'en:fact:noun',
  lemma: 'fact',
  partOfSpeech: 'noun',
  kind: 'word',
  forms: [],
  variants: [],
  pronunciations: [],
  frequency: null,
  senses: [sense('s1', [translation('facto', 'unmarked', ['masculine'])]), sense('s2')],
  unassignedTranslations: [
    { gloss: 'an honest observation', translations: [translation('facto', 'unmarked', ['masculine'])] },
    { gloss: 'something actual', translations: [translation('Facto'), translation('dado')] },
    { gloss: 'something which has become real', translations: [translation('facto', 'pt-PT')] },
  ],
  related: [],
  provenance: [{ source: 'wiktionary-kaikki', ref: 'fact' }],
});

describe('distinctTranslations', () => {
  it('shows a repeated translation once and keeps every place it occurs', () => {
    const items = distinctTranslations(fact);
    expect(items.map((item) => [item.text, item.variety])).toEqual([
      ['facto', 'unmarked'],
      ['dado', 'unmarked'],
      ['facto', 'pt-PT'],
    ]);
    expect(items[0]!.places).toEqual([
      { kind: 'sense', senseId: 's1' },
      { kind: 'gloss', gloss: 'an honest observation' },
      { kind: 'gloss', gloss: 'something actual' },
    ]);
    expect(items[0]!.labels).toEqual(['masculine']);
  });

  it('never merges varieties and never drops an occurrence', () => {
    const items = distinctTranslations(fact);
    const occurrences = fact.senses.reduce((total, item) => total + item.translations.length, 0) + fact.unassignedTranslations.reduce((total, group) => total + group.translations.length, 0);
    expect(items.reduce((total, item) => total + item.places.length, 0)).toBe(occurrences);
    expect(items.filter((item) => item.text.toLowerCase() === 'facto').map((item) => item.variety)).toEqual(['unmarked', 'pt-PT']);
  });
});
