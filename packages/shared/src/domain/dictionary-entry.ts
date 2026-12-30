import type { DictionaryEntry, TranslationVariety } from '../contracts/dictionary.js';

/** Where one occurrence of a translation comes from: a sense, or a gloss group of the source's translation table. */
export type TranslationPlace = { readonly kind: 'sense'; readonly senseId: string } | { readonly kind: 'gloss'; readonly gloss: string | null };

export interface DistinctTranslation {
  /** As written in its first occurrence. */
  readonly text: string;
  readonly variety: TranslationVariety;
  /** Every label of every occurrence, in order of first appearance. */
  readonly labels: readonly string[];
  /** Every occurrence, in entry order: senses first, then gloss groups. Nothing is dropped. */
  readonly places: readonly TranslationPlace[];
}

/**
 * The entry's translations, each shown once. Wiktionary often repeats a translation under several glosses of
 * one table ("facto" five times under "fact"); a reader needs it once, with where it occurs. The same text in
 * another variety stays separate (pt-PT and unmarked are different claims). Case is ignored for grouping only.
 */
export function distinctTranslations(entry: DictionaryEntry): DistinctTranslation[] {
  const byKey = new Map<string, { text: string; variety: TranslationVariety; labels: string[]; places: TranslationPlace[] }>();
  const add = (text: string, variety: TranslationVariety, labels: readonly string[], place: TranslationPlace) => {
    const key = `${variety}\u0000${text.toLocaleLowerCase('pt-PT')}`;
    let item = byKey.get(key);
    if (!item) {
      item = { text, variety, labels: [], places: [] };
      byKey.set(key, item);
    }
    for (const label of labels) if (!item.labels.includes(label)) item.labels.push(label);
    item.places.push(place);
  };
  for (const sense of entry.senses) {
    for (const translation of sense.translations) add(translation.text, translation.variety, translation.labels, { kind: 'sense', senseId: sense.id });
  }
  for (const group of entry.unassignedTranslations) {
    for (const translation of group.translations) add(translation.text, translation.variety, translation.labels, { kind: 'gloss', gloss: group.gloss });
  }
  return [...byKey.values()];
}
