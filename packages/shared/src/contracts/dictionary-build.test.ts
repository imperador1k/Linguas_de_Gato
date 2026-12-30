import { describe, expect, it } from 'vitest';
import { searchEnglish, searchPortuguese } from '../domain/dictionary-search.js';
import {
  cefrLabel,
  checkDictionaryCefrLayer,
  checkDictionaryIndex,
  checkDictionaryShard,
  dictionaryCefrLayerSchema,
  dictionaryEnglishIndexSchema,
  dictionaryIdRegistrySchema,
  dictionaryManifestSchema,
  dictionaryPortugueseIndexSchema,
  dictionaryShardSchema,
} from './dictionary.js';
// The Python pipeline's committed fixture build (tools/vocabulary-data/tests/fixtures/dictionary/expected),
// built from trimmed Wiktextract records; the Python tests check that it is what the pipeline writes.
import manifestFile from '../../../../tools/vocabulary-data/tests/fixtures/dictionary/expected/content/dictionary/manifest.json' with { type: 'json' };
import shard0 from '../../../../tools/vocabulary-data/tests/fixtures/dictionary/expected/content/dictionary/en-pt/0.1.0/entries/000.json' with { type: 'json' };
import shard1 from '../../../../tools/vocabulary-data/tests/fixtures/dictionary/expected/content/dictionary/en-pt/0.1.0/entries/001.json' with { type: 'json' };
import shard2 from '../../../../tools/vocabulary-data/tests/fixtures/dictionary/expected/content/dictionary/en-pt/0.1.0/entries/002.json' with { type: 'json' };
import searchEnFile from '../../../../tools/vocabulary-data/tests/fixtures/dictionary/expected/content/dictionary/en-pt/0.1.0/search-en.json' with { type: 'json' };
import searchPtFile from '../../../../tools/vocabulary-data/tests/fixtures/dictionary/expected/content/dictionary/en-pt/0.1.0/search-pt.json' with { type: 'json' };
import cefrFile from '../../../../tools/vocabulary-data/tests/fixtures/dictionary/expected/content/dictionary/en-pt/0.1.0/cefr.json' with { type: 'json' };
import registryFile from '../../../../tools/vocabulary-data/tests/fixtures/dictionary/expected/ids.json' with { type: 'json' };

const manifest = dictionaryManifestSchema.parse(manifestFile);
const english = dictionaryEnglishIndexSchema.parse(searchEnFile);
const portuguese = dictionaryPortugueseIndexSchema.parse(searchPtFile);

describe('the Python fixture build against the contracts', () => {
  it('has a valid manifest listing exactly these files', () => {
    expect(manifest.files.entries.map((file) => file.path)).toEqual(['en-pt/0.1.0/entries/000.json', 'en-pt/0.1.0/entries/001.json', 'en-pt/0.1.0/entries/002.json']);
    expect(manifest.files.cefr?.path).toBe('en-pt/0.1.0/cefr.json');
    expect(manifest.sources.map((source) => [source.id, source.layer, source.licence.id])).toEqual([
      ['wiktionary-kaikki', 'lexicon', 'CC-BY-SA-4.0'],
      ['cefr-j-1.6', 'cefr', 'CEFR-J-terms'],
      ['octanove-c1c2-1.0', 'cefr', 'CC-BY-SA-4.0'],
    ]);
  });

  it('has valid entries files, consistent with the manifest', () => {
    const shards = [shard0, shard1, shard2].map((file) => dictionaryShardSchema.parse(file));
    shards.forEach((shard, position) => expect(checkDictionaryShard(manifest, shard, position)).toEqual([]));
    const entries = shards.flatMap((shard) => shard.entries);
    expect(entries).toHaveLength(manifest.counts.entries);
    expect(entries.reduce((total, entry) => total + entry.senses.length, 0)).toBe(manifest.counts.senses);
  });

  it('has valid indexes and id registry', () => {
    expect(checkDictionaryIndex(manifest, english)).toEqual([]);
    expect(checkDictionaryIndex(manifest, portuguese)).toEqual([]);
    expect(dictionaryIdRegistrySchema.safeParse(registryFile).success).toBe(true);
  });

  it('has a valid CEFR layer that keeps disagreeing assessments (synthetic levels)', () => {
    const layer = dictionaryCefrLayerSchema.parse(cefrFile);
    expect(checkDictionaryCefrLayer(manifest, layer)).toEqual([]);
    const ids = new Set(english.entries.map((row) => row[0]));
    expect(layer.entries.every((item) => ids.has(item.entryId))).toBe(true);
    const labels = Object.fromEntries(layer.entries.map((item) => [item.entryId, cefrLabel(item.assessments)]));
    expect(labels['en:fact:noun']).toBe('A2 / C1');
    expect(labels['en:breakfast:verb']).toBe('C1 / C2');
    expect(cefrLabel(layer.entries.find((item) => item.entryId === 'en:cafe:noun')?.assessments)).toBe('Unclassified');
  });
});

describe('searching the Python-built indexes', () => {
  it('finds English lemmas, inflected forms and spelling variants', () => {
    expect(searchEnglish(english, 'breakfast').map((result) => [result.entryId, result.exact])).toEqual([
      ['en:breakfast:noun', true],
      ['en:breakfast:verb', true],
    ]);
    expect(searchEnglish(english, 'Looked  up').map((result) => [result.entryId, result.match])).toEqual([['en:look-up:verb', 'form']]);
    expect(searchEnglish(english, 'cafe').map((result) => [result.lemma, result.match])).toEqual([['café', 'lemma']]);
    expect(searchEnglish(english, 'colour').map((result) => [result.entryId, result.match])).toEqual([['en:color:noun', 'variant']]);
    expect(searchEnglish(english, 'color').map((result) => [result.entryId, result.match])).toEqual([['en:color:noun', 'lemma']]);
  });

  it('finds published Portuguese translations, never the excluded Brazilian ones', () => {
    expect(searchPortuguese(portuguese, 'pequeno-almoço').map((result) => [result.entryId, result.senseIds, result.variety])).toEqual([['en:breakfast:noun', [], 'pt-PT']]);
    expect(searchPortuguese(portuguese, 'tomar o').map((result) => [result.entryId, result.senseIds, result.translation])).toEqual([['en:breakfast:verb', ['s1'], 'tomar o pequeno-almoço']]);
    // "cor" is in five gloss groups of color: one result.
    expect(searchPortuguese(portuguese, 'cor').map((result) => [result.entryId, result.senseIds])).toEqual([['en:color:noun', []]]);
    expect(searchPortuguese(portuguese, 'ônibus')).toEqual([]);
    expect(searchPortuguese(portuguese, 'café da manhã')).toEqual([]);
    expect(searchPortuguese(portuguese, 'casa de banho').map((result) => result.entryId)).toEqual(['en:toilet:noun']);
  });
});
