import { speakingPromptSchema, type DictionaryEntry } from '@ldg/shared';
import { dictionaryLoader } from '../dictionary/data/dictionary-loader';
import { findIndexRow } from '../dictionary/dictionary-view';

export function dictionaryPrompt(entry: DictionaryEntry, senseId: string) {
  const sense = entry.senses.find(item => item.id === senseId);
  if (!sense) return null;
  return speakingPromptSchema.parse({
    source: 'custom',
    promptId: null,
    title: entry.lemma,
    instructions: sense.definition,
    points: [
      'Describe a real or imagined situation where this meaning fits.',
      `Use “${entry.lemma}” naturally in a sentence of your own.`,
      'Imagine your listener looks confused. Explain the same idea in different words.',
    ],
    category: 'everyday',
    level: null,
  });
}

export async function loadDictionaryTask(entryId: string, senseId: string) {
  const row = findIndexRow(await dictionaryLoader.englishIndex(), entryId);
  if (!row) return null;
  const entry = await dictionaryLoader.entry({ entryId, shard: row.shard });
  return entry && dictionaryPrompt(entry, senseId);
}
