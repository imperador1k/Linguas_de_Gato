import { describe, expect, it } from 'vitest';
import {
  cefrLabel,
  cefrLevels,
  checkDictionaryCefrLayer,
  checkDictionaryIndex,
  checkDictionaryShard,
  dictionaryCefrLayerSchema,
  dictionaryEnglishIndexSchema,
  dictionaryEntryIdSchema,
  dictionaryEntrySchema,
  dictionaryIdRegistrySchema,
  dictionaryManifestSchema,
  dictionaryPortugueseIndexSchema,
  dictionaryShardSchema,
  dictionaryTranslationSchema,
  dictionaryVariantSchema,
  type DictionaryManifest,
} from './dictionary.js';

/* Fixtures in the shape of docs/DICTIONARY.md; the text is illustrative, not extracted data. */

const SHA = 'a'.repeat(64);
const file = (path: string) => ({ path, bytes: 1024, sha256: SHA });
const wikt = { source: 'enwiktionary' };

function manifest(overrides: Record<string, unknown> = {}) {
  return {
    format: 'linguas-de-gato-dictionary',
    schemaVersion: 1,
    id: 'en-pt',
    version: '0.1.0',
    release: false,
    title: 'English–Portuguese Dictionary',
    language: 'en',
    translationLanguage: 'pt',
    licence: { id: 'CC-BY-SA-4.0', name: 'Creative Commons Attribution-ShareAlike 4.0 International', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
    sources: [
      {
        id: 'enwiktionary',
        name: 'English Wiktionary, extracted by Kaikki (wiktextract)',
        version: 'enwiktionary dump 2026-10-01',
        url: 'https://kaikki.org/dictionary/rawdata.html',
        layer: 'lexicon',
        distribution: 'public',
        licence: { id: 'CC-BY-SA-4.0', name: 'Creative Commons Attribution-ShareAlike 4.0 International', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
        terms: null,
        attribution: 'Wiktionary contributors; extracted with wiktextract (Ylonen, LREC 2022).',
        changes: 'English entries selected, senses and translations filtered, text normalised.',
        levels: [],
      },
      {
        id: 'cefr-j-1.6',
        name: 'CEFR-J Wordlist',
        version: '1.6',
        url: 'https://www.cefr-j.org/download.html',
        layer: 'cefr',
        distribution: 'internal',
        licence: { id: 'CEFR-J-terms', name: 'CEFR-J Wordlist terms of use', url: 'https://www.cefr-j.org/download.html' },
        terms: 'Free for research, education and commercial use with a proper citation; copyright Tono Laboratory, TUFS.',
        attribution: 'The CEFR-J Wordlist Version 1.6. Compiled by Yukio Tono, Tokyo University of Foreign Studies.',
        changes: 'Levels matched to entries by lemma and part of speech.',
        levels: ['A1', 'A2', 'B1', 'B2'],
      },
      {
        id: 'octanove-1.0',
        name: 'Octanove Vocabulary Profile C1/C2',
        version: '1.0',
        url: 'https://github.com/openlanguageprofiles/olp-en-cefrj',
        layer: 'cefr',
        distribution: 'public',
        licence: { id: 'CC-BY-SA-4.0', name: 'Creative Commons Attribution-ShareAlike 4.0 International', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
        terms: null,
        attribution: 'Octanove Vocabulary Profile C1/C2 1.0, Octanove Labs.',
        changes: 'Levels matched to entries by lemma and part of speech.',
        levels: ['C1', 'C2'],
      },
    ],
    files: {
      searchEnglish: file('en-pt/0.1.0/search-en.json'),
      searchPortuguese: file('en-pt/0.1.0/search-pt.json'),
      entries: [file('en-pt/0.1.0/entries/000.json')],
      cefr: file('en-pt/0.1.0/cefr.json'),
    },
    counts: { entries: 1, senses: 2 },
    ...overrides,
  };
}

function entry(overrides: Record<string, unknown> = {}) {
  return {
    id: 'en:book:verb',
    lemma: 'book',
    partOfSpeech: 'verb',
    kind: 'word',
    forms: [
      { text: 'books', labels: ['third-person singular'] },
      { text: 'booked', labels: ['past', 'past participle'] },
    ],
    variants: [],
    pronunciations: [{ ipa: '/bʊk/', region: 'UK', provenance: wikt }],
    frequency: null,
    senses: [
      {
        id: 's1',
        definition: 'To reserve a place, a ticket or a table in advance.',
        labels: ['transitive'],
        register: null,
        region: null,
        translations: [
          { text: 'reservar', variety: 'pt-PT', labels: [], provenance: wikt },
          { text: 'marcar', variety: 'unmarked', labels: [], provenance: wikt },
        ],
        examples: [{ text: 'We booked a table for eight.', translation: null, provenance: wikt }],
        synonyms: ['reserve'],
        antonyms: [],
        provenance: wikt,
      },
      {
        id: 's2',
        definition: 'To record the name of someone suspected of an offence.',
        labels: ['informal'],
        register: 'informal',
        region: 'UK',
        translations: [],
        examples: [],
        synonyms: [],
        antonyms: [],
        provenance: wikt,
      },
    ],
    unassignedTranslations: [],
    related: [{ entryId: 'en:book-in:verb', relation: 'phrasal_verb' }],
    provenance: [{ source: 'enwiktionary', ref: 'book' }],
    ...overrides,
  };
}

const shard = (entries: unknown[] = [entry()]) => ({ format: 'linguas-de-gato-dictionary-entries', schemaVersion: 1, dictionaryVersion: '0.1.0', shard: 0, entries });
const indexEntries = [['en:book:verb', 'book', 'verb', 'word', 0, 50]];
const englishIndex = (keys: unknown[] = [['book', [[0, 'lemma']]], ['booked', [[0, 'form']]]]) => ({
  format: 'linguas-de-gato-dictionary-search',
  schemaVersion: 1,
  dictionaryVersion: '0.1.0',
  direction: 'en-pt',
  entries: indexEntries,
  keys,
});
const portugueseIndex = (keys: unknown[] = [['marcar', [[0, ['s1'], 'marcar', 'unmarked']]], ['reservar', [[0, ['s1'], 'reservar', 'pt-PT']]]]) => ({
  format: 'linguas-de-gato-dictionary-search',
  schemaVersion: 1,
  dictionaryVersion: '0.1.0',
  direction: 'pt-en',
  entries: indexEntries,
  keys,
});
const cefrLayer = (entries: unknown[]) => ({ format: 'linguas-de-gato-dictionary-cefr', schemaVersion: 1, dictionaryVersion: '0.1.0', entries });

const issues = (result: { success: boolean; error?: { issues: { message: string }[] } }) => (result.success ? [] : result.error!.issues.map((issue) => issue.message));

describe('dictionary entries and senses', () => {
  it('accepts an entry with several senses, labels, regional data and provenance on every part', () => {
    const parsed = dictionaryEntrySchema.parse(entry());
    expect(parsed.senses.map((sense) => sense.id)).toEqual(['s1', 's2']);
    expect(parsed.senses[0]!.translations.map((translation) => translation.variety)).toEqual(['pt-PT', 'unmarked']);
    expect(dictionaryShardSchema.safeParse(shard()).success).toBe(true);
  });

  it('gives a spelling variant one region only when the source names one place, and keeps the places as labels', () => {
    const colour = { text: 'colour', region: null, labels: ['Commonwealth', 'Ireland'], provenance: wikt };
    expect(dictionaryEntrySchema.safeParse(entry({ lemma: 'color', id: 'en:color:noun', partOfSpeech: 'noun', variants: [colour] })).success).toBe(true);
    expect(dictionaryVariantSchema.safeParse({ ...colour, region: 'UK', labels: ['UK'] }).success).toBe(true);
    expect(dictionaryVariantSchema.safeParse({ ...colour, labels: ['Ireland', 'Ireland'] }).success).toBe(false);
    expect(dictionaryVariantSchema.safeParse({ text: 'colour', region: null, provenance: wikt }).success).toBe(false);
  });

  it('may say where the spelling is used (stage 8), and stays valid without it', () => {
    const spelling = { labels: ['Canada', 'US', 'alternative'], note: 'American spelling; Canadian spelling, alternative' };
    const parsed = dictionaryEntrySchema.parse(entry({ spelling }));
    expect(parsed.spelling).toEqual(spelling);
    expect(dictionaryEntrySchema.parse(entry()).spelling).toBeUndefined();
    expect(dictionaryEntrySchema.safeParse(entry({ spelling: { labels: ['US'], note: null } })).success).toBe(true);
    for (const wrong of [{ labels: [], note: null }, { labels: ['US', 'US'], note: null }, { labels: ['US'] }, { labels: ['US'], note: null, region: 'US' }, null]) {
      expect(dictionaryEntrySchema.safeParse(entry({ spelling: wrong })).success).toBe(false);
    }
  });

  it('has no Brazilian variety: Brazilian translations are left out of the published files', () => {
    expect(dictionaryTranslationSchema.safeParse({ text: 'reservar', variety: 'pt-BR', labels: [], provenance: wikt }).success).toBe(false);
    expect(dictionaryTranslationSchema.safeParse({ text: 'reservar', variety: 'pt', labels: [], provenance: wikt }).success).toBe(false);
  });

  it('keeps each translation a single item, with qualifiers in labels', () => {
    for (const text of ['reservar (lugar)', 'reservar / marcar', 'reservar; marcar', '[reservar]']) {
      expect(dictionaryTranslationSchema.safeParse({ text, variety: 'pt-PT', labels: [], provenance: wikt }).success).toBe(false);
    }
    expect(dictionaryTranslationSchema.safeParse({ text: 'reservar', variety: 'pt-PT', labels: ['formal'], provenance: wikt }).success).toBe(true);
  });

  it('refuses duplicate translations and duplicate sense ids', () => {
    const doubled = entry();
    (doubled.senses[0]!.translations as unknown[]).push({ text: 'Reservar', variety: 'pt-PT', labels: [], provenance: wikt });
    expect(issues(dictionaryEntrySchema.safeParse(doubled))).toContain('Duplicate translation "Reservar".');
    const twice = entry();
    twice.senses[1]!.id = 's1';
    expect(issues(dictionaryEntrySchema.safeParse(twice))).toContain('Duplicate sense id "s1".');
  });

  it('uses entry ids that end in the entry part of speech, with a number only to tell lemmas apart', () => {
    expect(dictionaryEntryIdSchema.safeParse('en:look-up:verb').success).toBe(true);
    expect(dictionaryEntryIdSchema.safeParse('en:us:noun:2').success).toBe(true);
    for (const id of ['en:Book:verb', 'en:book:verb:1', 'en:book:thing', 'pt:livro:noun', 'en:book--in:verb']) expect(dictionaryEntryIdSchema.safeParse(id).success).toBe(false);
    expect(issues(dictionaryEntrySchema.safeParse(entry({ id: 'en:book:noun' })))[0]).toMatch(/does not end in its part of speech/);
  });

  it('requires a register only when stated (null, never a default) and IPA in slashes or brackets', () => {
    const noRegister = entry();
    delete (noRegister.senses[1] as Partial<(typeof noRegister.senses)[number]>).register;
    expect(dictionaryEntrySchema.safeParse(noRegister).success).toBe(false);
    expect(dictionaryEntrySchema.safeParse(entry({ pronunciations: [{ ipa: 'bʊk', region: null, provenance: wikt }] })).success).toBe(false);
    expect(dictionaryEntrySchema.safeParse(entry({ pronunciations: [{ ipa: '[bʊk]', region: 'US', provenance: wikt }] })).success).toBe(true);
  });

  it('takes labels on a pronunciation, and leaves the field out when there is none', () => {
    const sound = (labels: unknown) => dictionaryEntrySchema.safeParse(entry({ pronunciations: [{ ipa: '/buːk/', region: null, labels, provenance: wikt }] })).success;
    expect(sound(['Scotland'])).toBe(true);
    expect(sound([])).toBe(false);
    expect(sound([''])).toBe(false);
  });

  it('takes up to 24 pronunciations: "real" has more than ten across regions', () => {
    const sounds = (count: number) => Array.from({ length: count }, (_, position) => ({ ipa: `/r${position}/`, region: null, provenance: wikt }));
    expect(dictionaryEntrySchema.safeParse(entry({ pronunciations: sounds(24) })).success).toBe(true);
    expect(dictionaryEntrySchema.safeParse(entry({ pronunciations: sounds(25) })).success).toBe(false);
  });

  it('keeps translations it cannot tie to a sense on the entry, with the source gloss', () => {
    const parsed = dictionaryEntrySchema.parse(entry({ unassignedTranslations: [{ gloss: 'to reserve', translations: [{ text: 'marcar', variety: 'unmarked', labels: [], provenance: wikt }] }] }));
    expect(parsed.unassignedTranslations[0]!.gloss).toBe('to reserve');
  });
});

describe('search indexes', () => {
  it('accepts sorted, normalised keys that point at listed entries and, in Portuguese, at a sense', () => {
    expect(dictionaryEnglishIndexSchema.safeParse(englishIndex()).success).toBe(true);
    expect(dictionaryPortugueseIndexSchema.safeParse(portugueseIndex()).success).toBe(true);
    expect(dictionaryPortugueseIndexSchema.safeParse(portugueseIndex([['marcar', [[0, [], 'marcar', 'unmarked']]]])).success).toBe(true);
  });

  it('gives each entry the number of languages that translate it, 0 included, and reads an index without it (0.1.4)', () => {
    for (const breadth of [0, 222, null]) expect(dictionaryEnglishIndexSchema.safeParse({ ...englishIndex(), entries: [['en:book:verb', 'book', 'verb', 'word', 0, breadth]] }).success).toBe(true);
    for (const breadth of [-1, 1.5, '3']) expect(dictionaryEnglishIndexSchema.safeParse({ ...englishIndex(), entries: [['en:book:verb', 'book', 'verb', 'word', 0, breadth]] }).success).toBe(false);
  });

  it('refuses unsorted, repeated or unnormalised keys and out-of-range entries', () => {
    expect(issues(dictionaryEnglishIndexSchema.safeParse(englishIndex([['booked', [[0, 'form']]], ['book', [[0, 'lemma']]]])))[0]).toMatch(/unique and sorted/);
    expect(issues(dictionaryEnglishIndexSchema.safeParse(englishIndex([['book', [[0, 'lemma']]], ['book', [[0, 'form']]]])))[0]).toMatch(/unique and sorted/);
    expect(issues(dictionaryEnglishIndexSchema.safeParse(englishIndex([['Book', [[0, 'lemma']]]])))[0]).toMatch(/not a normalised search key/);
    expect(issues(dictionaryPortugueseIndexSchema.safeParse(portugueseIndex([['país', [[0, ['s1'], 'país', 'pt-PT']]]])))[0]).toMatch(/not a normalised search key/);
    expect(issues(dictionaryEnglishIndexSchema.safeParse(englishIndex([['book', [[1, 'lemma']]]])))[0]).toMatch(/out of range/);
  });
});

describe('manifest, sources and licences', () => {
  it('accepts a manifest whose files follow the versioned layout', () => {
    expect(dictionaryManifestSchema.safeParse(manifest()).success).toBe(true);
  });

  it('licenses the lexicon CC BY-SA 4.0 and lists CEFR sources in their own layer', () => {
    expect(dictionaryManifestSchema.safeParse(manifest({ licence: { id: 'CC-BY-4.0', name: 'CC BY', url: 'https://creativecommons.org/licenses/by/4.0/' } })).success).toBe(false);
    const parsed = dictionaryManifestSchema.parse(manifest());
    expect(parsed.sources.filter((source) => source.layer === 'cefr').map((source) => [source.id, source.licence.id])).toEqual([
      ['cefr-j-1.6', 'CEFR-J-terms'],
      ['octanove-1.0', 'CC-BY-SA-4.0'],
    ]);
  });

  it('ships a CEFR file exactly when CEFR sources are listed, and each CEFR source names its levels', () => {
    const base = manifest();
    const lexiconOnly = { ...base, sources: base.sources.filter((source) => source.layer === 'lexicon') };
    expect(issues(dictionaryManifestSchema.safeParse(lexiconOnly))).toContain('A CEFR file ships exactly when CEFR sources are listed.');
    expect(dictionaryManifestSchema.safeParse({ ...lexiconOnly, files: { ...base.files, cefr: null } }).success).toBe(true);
    const noLevels = { ...base, sources: base.sources.map((source) => (source.id === 'octanove-1.0' ? { ...source, levels: [] } : source)) };
    expect(issues(dictionaryManifestSchema.safeParse(noLevels))).toContain('A CEFR source lists the levels it gives.');
  });

  it('marks each source public or internal, and lets only all-public builds be releases', () => {
    const base = manifest();
    expect(dictionaryManifestSchema.safeParse(base).success).toBe(true);
    expect(issues(dictionaryManifestSchema.safeParse({ ...base, release: true }))).toContain('A release build lists only sources that may be redistributed.');
    const publicOnly = { ...base, release: true, sources: base.sources.filter((source) => source.id !== 'cefr-j-1.6') };
    expect(dictionaryManifestSchema.safeParse(publicOnly).success).toBe(true);
    const { distribution: _, ...unmarked } = base.sources[0]!;
    expect(dictionaryManifestSchema.safeParse({ ...base, sources: [unmarked, ...base.sources.slice(1)] }).success).toBe(false);
    const { release: __, ...noRelease } = base;
    expect(dictionaryManifestSchema.safeParse(noRelease).success).toBe(false);
  });

  it('refuses files outside the version folder, misnumbered shards and duplicate sources', () => {
    const base = manifest();
    expect(dictionaryManifestSchema.safeParse({ ...base, files: { ...base.files, searchEnglish: file('en-pt/0.0.9/search-en.json') } }).success).toBe(false);
    expect(dictionaryManifestSchema.safeParse({ ...base, files: { ...base.files, entries: [file('en-pt/0.1.0/entries/001.json')] } }).success).toBe(false);
    expect(dictionaryManifestSchema.safeParse({ ...base, files: { ...base.files, cefr: file('../cefr.json') } }).success).toBe(false);
    expect(issues(dictionaryManifestSchema.safeParse({ ...base, sources: [...base.sources, base.sources[0]] }))).toContain('Duplicate source "enwiktionary".');
  });
});

describe('cross-file checks', () => {
  const parsedManifest: DictionaryManifest = dictionaryManifestSchema.parse(manifest());

  it('finds nothing wrong in consistent files', () => {
    expect(checkDictionaryShard(parsedManifest, dictionaryShardSchema.parse(shard()), 0)).toEqual([]);
    expect(checkDictionaryIndex(parsedManifest, dictionaryEnglishIndexSchema.parse(englishIndex()))).toEqual([]);
  });

  it('reports provenance that is not a lexicon source, and version or position mismatches', () => {
    const fromCefr = entry();
    fromCefr.senses[0]!.translations[0]!.provenance = { source: 'cefr-j-1.6' };
    fromCefr.senses[0]!.examples[0]!.provenance = { source: 'tatoeba' };
    const problems = checkDictionaryShard(parsedManifest, dictionaryShardSchema.parse({ ...shard([fromCefr]), dictionaryVersion: '0.0.9' }), 1);
    expect(problems).toEqual([
      'Shard 0 is version 0.0.9, the manifest 0.1.0.',
      'File 1 holds shard 0.',
      'en:book:verb/s1 translation: "cefr-j-1.6" is not a lexicon source of the manifest.',
      'en:book:verb/s1 example: "tatoeba" is not a lexicon source of the manifest.',
    ]);
    expect(checkDictionaryIndex(parsedManifest, dictionaryEnglishIndexSchema.parse({ ...englishIndex(), entries: [['en:book:verb', 'book', 'verb', 'word', 3, null]] }))).toEqual([
      'en:book:verb: shard 3 is not in the manifest.',
    ]);
  });
});

describe('CEFR layer', () => {
  const parsedManifest = dictionaryManifestSchema.parse(manifest());
  const assessment = (level: string, source: string, sourceVersion: string) => ({ level, source, sourceVersion, certainty: 'listed' });
  const classified = (entryId: string, ...assessments: unknown[]) => ({ entryId, assessments });

  it('takes A1–B2 from CEFR-J 1.6 and C1–C2 from Octanove 1.0, keeping every assessment', () => {
    const layer = dictionaryCefrLayerSchema.parse(
      cefrLayer([
        classified('en:book:verb', assessment('A2', 'cefr-j-1.6', '1.6')),
        // Sources disagree: both are kept, nothing decides between them.
        classified('en:bona-fide:adjective', assessment('B2', 'cefr-j-1.6', '1.6'), { ...assessment('C2', 'octanove-1.0', '1.0'), ref: 'bona fide (adjective)' }),
        // One source, two meanings at two levels.
        classified('en:cast:verb', assessment('C1', 'octanove-1.0', '1.0'), assessment('C2', 'octanove-1.0', '1.0')),
      ]),
    );
    expect(checkDictionaryCefrLayer(parsedManifest, layer)).toEqual([]);
    expect(cefrLabel(layer.entries[1]!.assessments)).toBe('B2 / C2');
  });

  it('refuses an entry listed twice, the same assessment twice or an entry without assessments', () => {
    expect(issues(dictionaryCefrLayerSchema.safeParse(cefrLayer([classified('en:book:verb', assessment('A2', 'cefr-j-1.6', '1.6')), classified('en:book:verb', assessment('B1', 'cefr-j-1.6', '1.6'))])))).toContain(
      '"en:book:verb" is listed more than once.',
    );
    expect(issues(dictionaryCefrLayerSchema.safeParse(cefrLayer([classified('en:book:verb', assessment('A2', 'cefr-j-1.6', '1.6'), assessment('A2', 'cefr-j-1.6', '1.6'))])))).toContain(
      '"en:book:verb" has cefr-j-1.6 A2 twice.',
    );
    expect(dictionaryCefrLayerSchema.safeParse(cefrLayer([classified('en:book:verb')])).success).toBe(false);
  });

  it('reports a level a source does not give, an older source version or an unknown source', () => {
    const layer = dictionaryCefrLayerSchema.parse(
      cefrLayer([
        classified('en:book:verb', assessment('C1', 'cefr-j-1.6', '1.6')),
        classified('en:look:verb', assessment('A1', 'cefr-j-1.6', '1.5')),
        classified('en:go:verb', assessment('A1', 'enwiktionary', '2026')),
      ]),
    );
    expect(checkDictionaryCefrLayer(parsedManifest, layer)).toEqual([
      'en:book:verb: cefr-j-1.6 does not give C1.',
      'en:look:verb: cefr-j-1.6 version 1.5, the manifest lists 1.6.',
      'en:go:verb: "enwiktionary" is not a CEFR source of the manifest.',
    ]);
  });

  it('accepts only the six levels and labels entries without one as Unclassified', () => {
    expect(dictionaryCefrLayerSchema.safeParse(cefrLayer([classified('en:book:verb', assessment('C3', 'cefr-j-1.6', '1.6'))])).success).toBe(false);
    expect(dictionaryCefrLayerSchema.safeParse(cefrLayer([classified('en:book:verb', { ...assessment('A2', 'cefr-j-1.6', '1.6'), certainty: 'guessed' })])).success).toBe(false);
    expect(cefrLabel(null)).toBe('Unclassified');
    expect(cefrLabel(undefined)).toBe('Unclassified');
    expect(cefrLabel([])).toBe('Unclassified');
    expect(cefrLabel([{ level: 'B2' }])).toBe('B2');
    expect(cefrLevels([{ level: 'C1' }, { level: 'A2' }, { level: 'C1' }])).toEqual(['A2', 'C1']);
  });
});

describe('id registry', () => {
  function registry(senses: unknown[], extra: Record<string, unknown> = {}) {
    return {
      format: 'linguas-de-gato-dictionary-ids',
      schemaVersion: 1,
      dictionaryId: 'en-pt',
      lastVersion: '0.2.0',
      entries: [{ id: 'en:book:verb', lemma: 'book', partOfSpeech: 'verb', status: 'active', introducedIn: '0.1.0', retiredIn: null, nextSense: 4, senses, ...extra }],
    };
  }
  const sense = (id: string, status = 'active', retiredIn: string | null = null) => ({ id, gloss: `gloss of ${id}`, status, introducedIn: '0.1.0', retiredIn });

  it('keeps retired ids listed with the version they left in', () => {
    expect(dictionaryIdRegistrySchema.safeParse(registry([sense('s1'), sense('s2', 'retired', '0.2.0'), sense('s3')])).success).toBe(true);
    expect(dictionaryIdRegistrySchema.safeParse(registry([sense('s2', 'retired', null)])).success).toBe(false);
    expect(dictionaryIdRegistrySchema.safeParse(registry([sense('s2', 'active', '0.2.0')])).success).toBe(false);
  });

  it('never hands out an id at or above nextSense, so a retired number cannot come back', () => {
    expect(issues(dictionaryIdRegistrySchema.safeParse(registry([sense('s4')])))).toContain('"s4" is not below nextSense 4.');
    expect(issues(dictionaryIdRegistrySchema.safeParse(registry([sense('s1'), sense('s1')])))).toContain('Duplicate sense id "s1".');
  });

  it('retires every sense of a retired entry', () => {
    expect(issues(dictionaryIdRegistrySchema.safeParse(registry([sense('s1')], { status: 'retired', retiredIn: '0.2.0' })))).toContain('A retired entry has only retired senses.');
  });
});
