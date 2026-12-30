import { z } from 'zod';
import { CEFR_LEVELS } from '../domain/languages.js';
import { searchKey } from '../domain/dictionary-search.js';
import { PARTS_OF_SPEECH } from './vocabulary-pack.js';
import { EXPRESSION_KINDS, VOCABULARY_REGISTERS } from './vocabulary.js';

/**
 * The Dictionary: a bilingual English → Portuguese reference library, built
 * offline by the Python pipeline and shipped as versioned static files. It is
 * separate from the Vocabulary Trainer's packs (`vocabulary-pack.ts`): its own
 * formats, its own files, its own sources. See docs/DICTIONARY.md.
 *
 * Files (paths relative to `content/dictionary/`):
 * - `manifest.json`: the current version, every file with its size and
 *   checksum, and every source with its licence and the changes made.
 * - `<id>/<version>/search-en.json`, `search-pt.json`: the search indexes.
 * - `<id>/<version>/entries/NNN.json`: the entries, a few hundred per file.
 * - `<id>/<version>/cefr.json`: CEFR assessments, a separate layer because its
 *   sources have their own terms (CEFR-J is not CC BY-SA); several per entry
 *   when sources disagree.
 *
 * Every cross-file rule (sources, versions, shard numbers) is checked by the
 * `check*` functions at the end, so a file can be validated on its own first.
 */

export const DICTIONARY_FORMAT = 'linguas-de-gato-dictionary';
export const DICTIONARY_ENTRIES_FORMAT = 'linguas-de-gato-dictionary-entries';
export const DICTIONARY_SEARCH_FORMAT = 'linguas-de-gato-dictionary-search';
export const DICTIONARY_CEFR_FORMAT = 'linguas-de-gato-dictionary-cefr';
export const DICTIONARY_ID_REGISTRY_FORMAT = 'linguas-de-gato-dictionary-ids';
/**
 * Version 1 is the first publishable format, the optional `spelling` field included. Once a dictionary is published,
 * any change that the apps already published would refuse raises it, here and in the pipeline (`SCHEMA_VERSION`): the
 * schemas are strict, so even a new optional field counts (docs/DICTIONARY.md §18.4). An older app reads `format` and
 * `schemaVersion` first and asks for a reload, so those two fields never change name, place or meaning.
 */
export const DICTIONARY_SCHEMA_VERSION = 1;

export const DICTIONARY_LIMITS = {
  maxShards: 500,
  maxEntriesPerShard: 1_000,
  maxSensesPerEntry: 60,
  maxTranslationsPerSense: 20,
  maxExamplesPerSense: 8,
  maxRelatedWordsPerSense: 30,
  maxForms: 40,
  maxPronunciations: 24,
  maxLabels: 12,
  maxLemmaChars: 120,
  maxDefinitionChars: 600,
  maxExampleChars: 400,
  maxTranslationChars: 120,
  maxLabelChars: 40,
  maxSearchKeyChars: 160,
} as const;

/** The trainer's parts of speech plus the few a general dictionary also needs. */
export const DICTIONARY_PARTS_OF_SPEECH = [...PARTS_OF_SPEECH, 'numeral', 'article', 'particle', 'prefix', 'suffix', 'abbreviation'] as const;
export type DictionaryPartOfSpeech = (typeof DICTIONARY_PARTS_OF_SPEECH)[number];

/** Regions for spellings, pronunciations and regional senses. */
export const DICTIONARY_REGIONS = ['UK', 'US', 'AU', 'CA', 'IE', 'NZ', 'ZA', 'IN'] as const;
export type DictionaryRegion = (typeof DICTIONARY_REGIONS)[number];

/**
 * Portuguese varieties a translation may carry. `pt-PT` means a source marks
 * it as European Portuguese; `unmarked` means no source names a variety, and
 * it must never be presented as guaranteed pt-PT. Translations a source marks
 * as Brazilian are left out of the published files (the build reports them),
 * so there is no value for them here.
 */
export const TRANSLATION_VARIETIES = ['pt-PT', 'unmarked'] as const;
export type TranslationVariety = (typeof TRANSLATION_VARIETIES)[number];

/** How a search key reaches an English entry. */
export const SEARCH_MATCH_KINDS = ['lemma', 'variant', 'form'] as const;
export type SearchMatchKind = (typeof SEARCH_MATCH_KINDS)[number];

export const RELATED_ENTRY_KINDS = ['phrasal_verb', 'idiom', 'derived', 'see_also'] as const;

/** Shown for an entry that no CEFR source lists; the data itself says `null`. */
export const UNCLASSIFIED_CEFR = 'Unclassified';

/** Source layers: the lexicon (entries and indexes) and the CEFR layer, licensed separately. */
export const DICTIONARY_LAYERS = ['lexicon', 'cefr'] as const;

/**
 * Whether a source's data may be redistributed with the app. `internal`: the source register approves it for
 * internal use only (CEFR-J 1.6: `approved_internal`), so its data never ships in public files.
 */
export const DICTIONARY_DISTRIBUTIONS = ['public', 'internal'] as const;
export type DictionaryDistribution = (typeof DICTIONARY_DISTRIBUTIONS)[number];

const text = (max: number) => z.string().trim().min(1).max(max);
const label = text(DICTIONARY_LIMITS.maxLabelChars);
const labels = z.array(label).max(DICTIONARY_LIMITS.maxLabels);
const semver = z.string().regex(/^\d+\.\d+\.\d+$/, 'Use a version like 1.0.0.');
const sha256 = z.string().regex(/^[0-9a-f]{64}$/, 'Use a lower-case sha256.');
const count = z.number().int().nonnegative();

export const dictionarySourceIdSchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9][a-z0-9._-]*$/, 'Use lower-case letters, digits and . _ -');

/**
 * Entry ids: `en:<slug>:<part of speech>`, the same scheme as the trainer's
 * packs, plus `:<n>` (n ≥ 2) when two lemmas share a slug ("US" and "us").
 * The slug is the lemma with accents removed, lower-cased, and every run of
 * other characters replaced by one hyphen. The id registry assigns ids, so a
 * published id never changes meaning.
 */
export const dictionaryEntryIdSchema = z
  .string()
  .max(160)
  .regex(/^en:[a-z0-9]+(?:-[a-z0-9]+)*:[a-z]+(?::(?:[2-9]|[1-9]\d+))?$/, 'Use en:<slug>:<part of speech>[:<n ≥ 2>].')
  .refine((value) => (DICTIONARY_PARTS_OF_SPEECH as readonly string[]).includes(value.split(':')[2] ?? ''), 'Unknown part of speech in the entry id.');

/** Sense ids are assigned in order within an entry by the id registry and never reused. */
export const dictionarySenseIdSchema = z.string().regex(/^s[1-9]\d{0,3}$/, 'Use s1, s2, …');

/** Where a piece of content came from: a source of the manifest, and optionally the record in it (a Wiktionary page title, a list row). */
export const dictionaryProvenanceSchema = z.object({ source: dictionarySourceIdSchema, ref: text(200).optional() }).strict();
export type DictionaryProvenance = z.infer<typeof dictionaryProvenanceSchema>;

// Translations are display text and Portuguese search keys: one alternative
// each, with qualifiers in labels rather than in brackets.
const translationText = text(DICTIONARY_LIMITS.maxTranslationChars).refine((value) => !/[()[\]/;…]/.test(value), 'Write one translation per item, without brackets, slashes or semicolons; put qualifiers in labels.');

export const dictionaryTranslationSchema = z
  .object({
    text: translationText,
    variety: z.enum(TRANSLATION_VARIETIES),
    labels,
    provenance: dictionaryProvenanceSchema,
  })
  .strict();
export type DictionaryTranslation = z.infer<typeof dictionaryTranslationSchema>;

export const dictionaryExampleSchema = z
  .object({
    /** The English sentence. */
    text: text(DICTIONARY_LIMITS.maxExampleChars),
    translation: z.object({ text: text(DICTIONARY_LIMITS.maxExampleChars), variety: z.enum(TRANSLATION_VARIETIES) }).strict().nullable(),
    provenance: dictionaryProvenanceSchema,
  })
  .strict();
export type DictionaryExample = z.infer<typeof dictionaryExampleSchema>;

const relatedWords = z.array(text(DICTIONARY_LIMITS.maxLemmaChars)).max(DICTIONARY_LIMITS.maxRelatedWordsPerSense);

function duplicateTranslations(translations: readonly DictionaryTranslation[]): string[] {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const translation of translations) {
    const key = `${translation.variety}:${translation.text.toLowerCase()}`;
    if (seen.has(key)) duplicates.push(translation.text);
    seen.add(key);
  }
  return duplicates;
}

export const dictionarySenseSchema = z
  .object({
    id: dictionarySenseIdSchema,
    /** English definition. */
    definition: text(DICTIONARY_LIMITS.maxDefinitionChars),
    /** Usage labels as the source gives them: "transitive", "figurative", "dated"… */
    labels,
    /** Only when a source states it; never defaulted to neutral. */
    register: z.enum(VOCABULARY_REGISTERS).nullable(),
    region: z.enum(DICTIONARY_REGIONS).nullable(),
    /** Only translations reliably matched to this sense; the rest stay on the entry (`unassignedTranslations`). */
    translations: z.array(dictionaryTranslationSchema).max(DICTIONARY_LIMITS.maxTranslationsPerSense),
    examples: z.array(dictionaryExampleSchema).max(DICTIONARY_LIMITS.maxExamplesPerSense),
    synonyms: relatedWords,
    antonyms: relatedWords,
    provenance: dictionaryProvenanceSchema,
  })
  .strict()
  .superRefine((sense, context) => {
    for (const duplicate of duplicateTranslations(sense.translations)) context.addIssue({ code: 'custom', path: ['translations'], message: `Duplicate translation "${duplicate}".` });
  });
export type DictionarySense = z.infer<typeof dictionarySenseSchema>;

/**
 * Another spelling of the lemma. `region` only when the source names exactly one place with a code ("US");
 * `labels` keep the places as the source names them ("Commonwealth", "Ireland"), so "colour" can say where it
 * is used without being forced into one region.
 */
export const dictionaryVariantSchema = z
  .object({
    text: text(DICTIONARY_LIMITS.maxLemmaChars),
    region: z.enum(DICTIONARY_REGIONS).nullable(),
    labels: z
      .array(text(40))
      .max(12)
      .refine((values) => new Set(values).size === values.length, 'Labels are distinct.'),
    provenance: dictionaryProvenanceSchema,
  })
  .strict();
export type DictionaryVariant = z.infer<typeof dictionaryVariantSchema>;

export const dictionaryEntrySchema = z
  .object({
    id: dictionaryEntryIdSchema,
    /** The dictionary form in its original spelling, shown as is. */
    lemma: text(DICTIONARY_LIMITS.maxLemmaChars),
    partOfSpeech: z.enum(DICTIONARY_PARTS_OF_SPEECH),
    kind: z.enum(EXPRESSION_KINDS),
    /** Inflected forms with the source's labels ("plural", "past participle"). */
    forms: z.array(z.object({ text: text(DICTIONARY_LIMITS.maxLemmaChars), labels }).strict()).max(DICTIONARY_LIMITS.maxForms),
    /**
     * Other spellings of the same lemma. A spelling whose only senses point here ("colour": "Commonwealth and
     * Ireland standard spelling of color.") is a variant of this entry, not an entry of its own.
     */
    variants: z.array(dictionaryVariantSchema).max(10),
    pronunciations: z
      .array(
        z
          .object({
            ipa: text(120).refine((value) => /^\/.+\/$|^\[.+\]$/.test(value), 'IPA goes between /slashes/ or [brackets].'),
            region: z.enum(DICTIONARY_REGIONS).nullable(),
            /**
             * Places without a region code ("Scotland"), limits on use ("dated") and strong or weak forms, as the source
             * gives them. A place here is another place of the same transcription, not a part of `region`: the source
             * lists "General American, Atlantic Canada" together. Left out when there is none: only then does the
             * transcription read as the general one.
             */
            labels: labels.min(1).optional(),
            provenance: dictionaryProvenanceSchema,
          })
          .strict(),
      )
      .max(DICTIONARY_LIMITS.maxPronunciations),
    /**
     * Rank in a redistributable frequency list (1 = most frequent). Always null today: no build publishes ranks until the
     * licence question of docs/DICTIONARY.md §19.2 is settled.
     */
    frequency: z.object({ rank: z.number().int().positive(), source: dictionarySourceIdSchema }).strict().nullable(),
    senses: z.array(dictionarySenseSchema).min(1).max(DICTIONARY_LIMITS.maxSensesPerEntry),
    /** Translations the build could not tie to one sense reliably, grouped by the source's own gloss. */
    unassignedTranslations: z
      .array(z.object({ gloss: text(300).nullable(), translations: z.array(dictionaryTranslationSchema).min(1).max(DICTIONARY_LIMITS.maxTranslationsPerSense) }).strict())
      .max(20),
    related: z.array(z.object({ entryId: dictionaryEntryIdSchema, relation: z.enum(RELATED_ENTRY_KINDS) }).strict()).max(30),
    /** The records the entry was built from (for attribution links). */
    provenance: z.array(dictionaryProvenanceSchema).min(1).max(5),
    /**
     * Where this spelling of the lemma is used, when the headword line says so ("center": US, Canada, alternative;
     * "apologize": American spelling, Oxford British English). It describes the spelling, not any one sense, so the
     * build takes it off the senses (docs/DICTIONARY.md §9). `note` is the headword line's own wording, when it has
     * one. Optional and written only when present (stage 8), so older files stay valid.
     */
    spelling: z
      .object({
        labels: labels.min(1).refine((values) => new Set(values).size === values.length, 'Labels are distinct.'),
        note: text(200).nullable(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .superRefine((entry, context) => {
    if (entry.id.split(':')[2] !== entry.partOfSpeech) context.addIssue({ code: 'custom', path: ['id'], message: `The id "${entry.id}" does not end in its part of speech "${entry.partOfSpeech}".` });
    const senseIds = new Set<string>();
    entry.senses.forEach((sense, index) => {
      if (senseIds.has(sense.id)) context.addIssue({ code: 'custom', path: ['senses', index, 'id'], message: `Duplicate sense id "${sense.id}".` });
      senseIds.add(sense.id);
    });
    entry.related.forEach((related, index) => {
      if (related.entryId === entry.id) context.addIssue({ code: 'custom', path: ['related', index, 'entryId'], message: 'An entry cannot be related to itself.' });
    });
  });
export type DictionaryEntry = z.infer<typeof dictionaryEntrySchema>;

/** One entries file. Shard n is the n-th file of the manifest. */
export const dictionaryShardSchema = z
  .object({
    format: z.literal(DICTIONARY_ENTRIES_FORMAT),
    schemaVersion: z.literal(DICTIONARY_SCHEMA_VERSION),
    dictionaryVersion: semver,
    shard: z.number().int().nonnegative().max(DICTIONARY_LIMITS.maxShards - 1),
    entries: z.array(dictionaryEntrySchema).min(1).max(DICTIONARY_LIMITS.maxEntriesPerShard),
  })
  .strict()
  .superRefine((shard, context) => {
    const ids = new Set<string>();
    shard.entries.forEach((entry, index) => {
      if (ids.has(entry.id)) context.addIssue({ code: 'custom', path: ['entries', index, 'id'], message: `Duplicate entry id "${entry.id}".` });
      ids.add(entry.id);
    });
  });
export type DictionaryShard = z.infer<typeof dictionaryShardSchema>;

// --- Search indexes ---------------------------------------------------------------------------------

/**
 * [entry id, lemma, part of speech, kind, shard, translation breadth]: enough to list a result without opening its shard.
 * The breadth is how many languages Wiktionary translates this lemma and part of speech into. It only orders results of
 * the same quality, and it is not a frequency: it says which part of speech is the central one ("go": 222 for the verb,
 * 52 for the noun). Null in builds made before stage 13 (0.1.4), which have no such number.
 */
export const dictionaryIndexEntrySchema = z.tuple([
  dictionaryEntryIdSchema,
  text(DICTIONARY_LIMITS.maxLemmaChars),
  z.enum(DICTIONARY_PARTS_OF_SPEECH),
  z.enum(EXPRESSION_KINDS),
  z.number().int().nonnegative().max(DICTIONARY_LIMITS.maxShards - 1),
  z.number().int().nonnegative().nullable(),
]);
export type DictionaryIndexEntry = z.infer<typeof dictionaryIndexEntrySchema>;

const searchKeySchema = z.string().min(1).max(DICTIONARY_LIMITS.maxSearchKeyChars);
const entryIndex = z.number().int().nonnegative();

/** English key → [entry index, how the key reaches it]. */
export const englishKeySchema = z.tuple([searchKeySchema, z.array(z.tuple([entryIndex, z.enum(SEARCH_MATCH_KINDS)])).min(1)]);
/**
 * Portuguese key → [entry index, the senses the translation is tied to (empty: only in the entry's gloss
 * groups), the translation as written, its variety]. One target per entry, text and variety: a translation the
 * source repeats in several senses or gloss groups is one search result; the entry keeps every occurrence.
 */
export const portugueseKeySchema = z.tuple([
  searchKeySchema,
  z
    .array(
      z.tuple([
        entryIndex,
        z
          .array(dictionarySenseIdSchema)
          .max(DICTIONARY_LIMITS.maxSensesPerEntry)
          .refine((ids) => ids.every((id, position) => position === 0 || Number(ids[position - 1]!.slice(1)) < Number(id.slice(1))), 'Sense ids are distinct and in order.'),
        translationText,
        z.enum(TRANSLATION_VARIETIES),
      ]),
    )
    .min(1)
    .refine((targets) => new Set(targets.map(([position, , text, variety]) => `${position}\u0000${text}\u0000${variety}`)).size === targets.length, 'An entry is listed once per translation and variety.'),
]);

type KeyRows = readonly (readonly [string, readonly (readonly [number, ...unknown[]])[]])[];

/** Keys must be search keys already, in strictly ascending code-unit order (binary search relies on it), and point at listed entries. */
function checkKeys(index: { entries: readonly DictionaryIndexEntry[]; keys: KeyRows }, context: z.RefinementCtx): void {
  const ids = new Set<string>();
  index.entries.forEach(([id], position) => {
    if (ids.has(id)) context.addIssue({ code: 'custom', path: ['entries', position, 0], message: `Duplicate entry id "${id}".` });
    ids.add(id);
  });
  index.keys.forEach(([key, targets], position) => {
    if (searchKey(key) !== key) context.addIssue({ code: 'custom', path: ['keys', position, 0], message: `"${key}" is not a normalised search key.` });
    const previous = index.keys[position - 1]?.[0];
    if (previous !== undefined && !(previous < key)) context.addIssue({ code: 'custom', path: ['keys', position, 0], message: `Keys must be unique and sorted ("${previous}" before "${key}").` });
    targets.forEach(([target], targetPosition) => {
      if (target >= index.entries.length) context.addIssue({ code: 'custom', path: ['keys', position, 1, targetPosition, 0], message: `Entry index ${target} is out of range.` });
    });
  });
}

const indexHeader = {
  format: z.literal(DICTIONARY_SEARCH_FORMAT),
  schemaVersion: z.literal(DICTIONARY_SCHEMA_VERSION),
  dictionaryVersion: semver,
  entries: z.array(dictionaryIndexEntrySchema).min(1),
};

/** English → Portuguese: lemmas, variants and inflected forms. */
export const dictionaryEnglishIndexSchema = z
  .object({ ...indexHeader, direction: z.literal('en-pt'), keys: z.array(englishKeySchema).min(1) })
  .strict()
  .superRefine(checkKeys);
export type DictionaryEnglishIndex = z.infer<typeof dictionaryEnglishIndexSchema>;

/** Portuguese → English: the published translations, pointing at their sense. */
export const dictionaryPortugueseIndexSchema = z
  .object({ ...indexHeader, direction: z.literal('pt-en'), keys: z.array(portugueseKeySchema).min(1) })
  .strict()
  .superRefine(checkKeys);
export type DictionaryPortugueseIndex = z.infer<typeof dictionaryPortugueseIndexSchema>;

// --- CEFR -------------------------------------------------------------------------------------------

/**
 * One CEFR assessment, as a source gives it, for one lemma in one part of
 * speech (not per sense). `listed`: the source lists it. `estimated`: an
 * estimate with a named estimator; none is planned, and levels are never
 * invented. `ref` is the source's own row (headword and part of speech), so
 * a level can be traced back to it.
 */
export const dictionaryCefrSchema = z
  .object({
    level: z.enum(CEFR_LEVELS),
    source: dictionarySourceIdSchema,
    sourceVersion: text(40),
    certainty: z.enum(['listed', 'estimated']),
    ref: text(200).optional(),
  })
  .strict();
export type DictionaryCefr = z.infer<typeof dictionaryCefrSchema>;

/**
 * The CEFR layer: for each classified entry, every assessment its sources
 * give. Sources may disagree (CEFR-J B2, Octanove C1) and a source may list a
 * lemma at two levels (one per meaning); all of them are kept, never reduced
 * to one by a rule. Entries the layer does not list are unclassified.
 */
export const dictionaryCefrLayerSchema = z
  .object({
    format: z.literal(DICTIONARY_CEFR_FORMAT),
    schemaVersion: z.literal(DICTIONARY_SCHEMA_VERSION),
    dictionaryVersion: semver,
    entries: z.array(z.object({ entryId: dictionaryEntryIdSchema, assessments: z.array(dictionaryCefrSchema).min(1).max(12) }).strict()),
  })
  .strict()
  .superRefine((layer, context) => {
    const ids = new Set<string>();
    layer.entries.forEach(({ entryId, assessments }, index) => {
      if (ids.has(entryId)) context.addIssue({ code: 'custom', path: ['entries', index, 'entryId'], message: `"${entryId}" is listed more than once.` });
      ids.add(entryId);
      const seen = new Set<string>();
      assessments.forEach((assessment, position) => {
        const key = `${assessment.source}:${assessment.level}`;
        if (seen.has(key)) context.addIssue({ code: 'custom', path: ['entries', index, 'assessments', position], message: `"${entryId}" has ${assessment.source} ${assessment.level} twice.` });
        seen.add(key);
      });
    });
  });
export type DictionaryCefrLayer = z.infer<typeof dictionaryCefrLayerSchema>;

/** The distinct levels of an entry's assessments, from A1 to C2. */
export function cefrLevels(assessments: readonly Pick<DictionaryCefr, 'level'>[] | null | undefined): DictionaryCefr['level'][] {
  const levels = new Set((assessments ?? []).map((assessment) => assessment.level));
  return CEFR_LEVELS.filter((level) => levels.has(level));
}

/** The label for an entry's level: "B1", "B2 / C1" when assessments differ, or "Unclassified". */
export function cefrLabel(assessments: readonly Pick<DictionaryCefr, 'level'>[] | null | undefined): string {
  const levels = cefrLevels(assessments);
  return levels.length ? levels.join(' / ') : UNCLASSIFIED_CEFR;
}

// --- Manifest ---------------------------------------------------------------------------------------

/** A source and everything its licence asks us to say about it. */
export const dictionarySourceSchema = z
  .object({
    id: dictionarySourceIdSchema,
    name: text(160),
    version: text(120),
    url: z.string().url().max(300),
    layer: z.enum(DICTIONARY_LAYERS),
    /** From the source register: `internal` sources are usable in development builds and never redistributed. */
    distribution: z.enum(DICTIONARY_DISTRIBUTIONS),
    licence: z.object({ id: text(60), name: text(160), url: z.string().url().max(300).nullable() }).strict(),
    /** Terms that are not a public licence (CEFR-J), summarised with their source; null for a public licence. */
    terms: text(600).nullable(),
    /** The attribution or citation text, as the source asks for it. */
    attribution: text(600),
    /** What we changed (extraction, filtering, normalisation), as attribution licences require. */
    changes: text(600),
    /** For the CEFR layer: the levels this source may give (CEFR-J A1–B2, Octanove C1–C2). Empty for the lexicon. */
    levels: z.array(z.enum(CEFR_LEVELS)).max(6),
  })
  .strict()
  .superRefine((source, context) => {
    if (source.layer === 'cefr' && source.levels.length === 0) context.addIssue({ code: 'custom', path: ['levels'], message: 'A CEFR source lists the levels it gives.' });
    if (source.layer === 'lexicon' && source.levels.length > 0) context.addIssue({ code: 'custom', path: ['levels'], message: 'Only CEFR sources give levels.' });
  });
export type DictionarySource = z.infer<typeof dictionarySourceSchema>;

export const dictionaryFileSchema = z
  .object({
    /** Relative to the manifest's folder; always inside `<id>/<version>/`. */
    path: z
      .string()
      .max(200)
      .regex(/^[a-z0-9][a-z0-9._/-]*\.json$/, 'Use a relative .json path.')
      .refine((value) => !value.split('/').includes('..'), 'Paths cannot leave the dictionary folder.'),
    bytes: z.number().int().positive(),
    sha256,
  })
  .strict();
export type DictionaryFile = z.infer<typeof dictionaryFileSchema>;

export const dictionaryManifestSchema = z
  .object({
    format: z.literal(DICTIONARY_FORMAT),
    schemaVersion: z.literal(DICTIONARY_SCHEMA_VERSION),
    id: z.literal('en-pt'),
    version: semver,
    /**
     * A release build may be published: its lexicon input is the pinned source file and every source is `public`.
     * A development build (false) is for local work only and is never served from the app's public files.
     */
    release: z.boolean(),
    title: text(80),
    language: z.literal('en'),
    translationLanguage: z.literal('pt'),
    /** The licence of the lexicon files (entries and indexes). The CEFR layer follows its own sources. */
    licence: z.object({ id: z.literal('CC-BY-SA-4.0'), name: text(160), url: z.string().url().max(300) }).strict(),
    sources: z.array(dictionarySourceSchema).min(1).max(20),
    files: z
      .object({
        searchEnglish: dictionaryFileSchema,
        searchPortuguese: dictionaryFileSchema,
        entries: z.array(dictionaryFileSchema).min(1).max(DICTIONARY_LIMITS.maxShards),
        cefr: dictionaryFileSchema.nullable(),
      })
      .strict(),
    counts: z.object({ entries: count, senses: count }).strict(),
  })
  .strict()
  .superRefine((manifest, context) => {
    const ids = new Set<string>();
    manifest.sources.forEach((source, index) => {
      if (ids.has(source.id)) context.addIssue({ code: 'custom', path: ['sources', index, 'id'], message: `Duplicate source "${source.id}".` });
      ids.add(source.id);
    });
    if (!manifest.sources.some((source) => source.layer === 'lexicon')) context.addIssue({ code: 'custom', path: ['sources'], message: 'At least one lexicon source is needed.' });
    if (manifest.release && manifest.sources.some((source) => source.distribution !== 'public')) {
      context.addIssue({ code: 'custom', path: ['release'], message: 'A release build lists only sources that may be redistributed.' });
    }
    const hasCefrSources = manifest.sources.some((source) => source.layer === 'cefr');
    if (hasCefrSources !== (manifest.files.cefr !== null)) context.addIssue({ code: 'custom', path: ['files', 'cefr'], message: 'A CEFR file ships exactly when CEFR sources are listed.' });
    const folder = `${manifest.id}/${manifest.version}/`;
    const expected: [string, DictionaryFile | null][] = [
      [`${folder}search-en.json`, manifest.files.searchEnglish],
      [`${folder}search-pt.json`, manifest.files.searchPortuguese],
      [`${folder}cefr.json`, manifest.files.cefr],
      ...manifest.files.entries.map((file, index): [string, DictionaryFile] => [`${folder}entries/${String(index).padStart(3, '0')}.json`, file]),
    ];
    for (const [path, file] of expected) {
      if (file && file.path !== path) context.addIssue({ code: 'custom', path: ['files'], message: `Expected "${path}", found "${file.path}".` });
    }
  });
export type DictionaryManifest = z.infer<typeof dictionaryManifestSchema>;

// --- Stable ids -------------------------------------------------------------------------------------

const lifecycle = { status: z.enum(['active', 'retired']), introducedIn: semver, retiredIn: semver.nullable() };

/**
 * The versioned id registry kept with the pipeline (never shipped). Every id
 * ever published stays listed; a retired id is never given to anything else.
 * `nextSense` only grows, so a new sense never takes a retired sense's id.
 * `gloss` is the definition the sense was last matched on.
 */
export const dictionaryIdRegistrySchema = z
  .object({
    format: z.literal(DICTIONARY_ID_REGISTRY_FORMAT),
    schemaVersion: z.literal(DICTIONARY_SCHEMA_VERSION),
    dictionaryId: z.literal('en-pt'),
    lastVersion: semver,
    entries: z.array(
      z
        .object({
          id: dictionaryEntryIdSchema,
          lemma: text(DICTIONARY_LIMITS.maxLemmaChars),
          partOfSpeech: z.enum(DICTIONARY_PARTS_OF_SPEECH),
          ...lifecycle,
          nextSense: z.number().int().positive(),
          senses: z.array(
            z
              .object({
                id: dictionarySenseIdSchema,
                gloss: text(DICTIONARY_LIMITS.maxDefinitionChars),
                /** Labels, register and region, sorted: they tell equal definitions apart between versions. */
                labels: z.array(text(40)).max(16).optional(),
                ...lifecycle,
              })
              .strict(),
          ),
        })
        .strict(),
    ),
  })
  .strict()
  .superRefine((registry, context) => {
    const ids = new Set<string>();
    registry.entries.forEach((entry, index) => {
      const path = ['entries', index];
      if (ids.has(entry.id)) context.addIssue({ code: 'custom', path: [...path, 'id'], message: `Duplicate entry id "${entry.id}".` });
      ids.add(entry.id);
      if ((entry.status === 'retired') !== (entry.retiredIn !== null)) context.addIssue({ code: 'custom', path: [...path, 'retiredIn'], message: 'A retired id records the version it was retired in, and only a retired one does.' });
      const senseIds = new Set<string>();
      entry.senses.forEach((sense, senseIndex) => {
        const sensePath = [...path, 'senses', senseIndex];
        if (senseIds.has(sense.id)) context.addIssue({ code: 'custom', path: [...sensePath, 'id'], message: `Duplicate sense id "${sense.id}".` });
        senseIds.add(sense.id);
        if (Number(sense.id.slice(1)) >= entry.nextSense) context.addIssue({ code: 'custom', path: [...sensePath, 'id'], message: `"${sense.id}" is not below nextSense ${entry.nextSense}.` });
        if ((sense.status === 'retired') !== (sense.retiredIn !== null)) context.addIssue({ code: 'custom', path: [...sensePath, 'retiredIn'], message: 'A retired id records the version it was retired in, and only a retired one does.' });
        if (entry.status === 'retired' && sense.status !== 'retired') context.addIssue({ code: 'custom', path: [...sensePath, 'status'], message: 'A retired entry has only retired senses.' });
      });
    });
  });
export type DictionaryIdRegistry = z.infer<typeof dictionaryIdRegistrySchema>;

// --- Cross-file checks ------------------------------------------------------------------------------

function lexiconSources(manifest: DictionaryManifest): Set<string> {
  return new Set(manifest.sources.filter((source) => source.layer === 'lexicon').map((source) => source.id));
}

/** Problems between an entries file and the manifest (version, position, sources); empty when consistent. */
export function checkDictionaryShard(manifest: DictionaryManifest, shard: DictionaryShard, position: number): string[] {
  const problems: string[] = [];
  if (shard.dictionaryVersion !== manifest.version) problems.push(`Shard ${shard.shard} is version ${shard.dictionaryVersion}, the manifest ${manifest.version}.`);
  if (shard.shard !== position) problems.push(`File ${position} holds shard ${shard.shard}.`);
  const sources = lexiconSources(manifest);
  const check = (where: string, source: string) => {
    if (!sources.has(source)) problems.push(`${where}: "${source}" is not a lexicon source of the manifest.`);
  };
  for (const entry of shard.entries) {
    entry.provenance.forEach((item) => check(entry.id, item.source));
    entry.variants.forEach((item) => check(`${entry.id} variant`, item.provenance.source));
    entry.pronunciations.forEach((item) => check(`${entry.id} pronunciation`, item.provenance.source));
    if (entry.frequency) check(`${entry.id} frequency`, entry.frequency.source);
    entry.unassignedTranslations.forEach((group) => group.translations.forEach((item) => check(`${entry.id} translation`, item.provenance.source)));
    for (const sense of entry.senses) {
      const where = `${entry.id}/${sense.id}`;
      check(where, sense.provenance.source);
      sense.translations.forEach((item) => check(`${where} translation`, item.provenance.source));
      sense.examples.forEach((item) => check(`${where} example`, item.provenance.source));
    }
  }
  return problems;
}

/** Problems between a search index and the manifest (version, shard numbers). */
export function checkDictionaryIndex(manifest: DictionaryManifest, index: DictionaryEnglishIndex | DictionaryPortugueseIndex): string[] {
  const problems: string[] = [];
  if (index.dictionaryVersion !== manifest.version) problems.push(`The ${index.direction} index is version ${index.dictionaryVersion}, the manifest ${manifest.version}.`);
  for (const [id, , , , shard] of index.entries) {
    if (shard >= manifest.files.entries.length) problems.push(`${id}: shard ${shard} is not in the manifest.`);
  }
  return problems;
}

/** Problems between the CEFR layer and the manifest: each level from a listed CEFR source, in its version and range. */
export function checkDictionaryCefrLayer(manifest: DictionaryManifest, layer: DictionaryCefrLayer): string[] {
  const problems: string[] = [];
  if (layer.dictionaryVersion !== manifest.version) problems.push(`The CEFR layer is version ${layer.dictionaryVersion}, the manifest ${manifest.version}.`);
  const sources = new Map(manifest.sources.filter((source) => source.layer === 'cefr').map((source) => [source.id, source]));
  for (const { entryId, assessments } of layer.entries) {
    for (const cefr of assessments) {
      const source = sources.get(cefr.source);
      if (!source) problems.push(`${entryId}: "${cefr.source}" is not a CEFR source of the manifest.`);
      else {
        if (!source.levels.includes(cefr.level)) problems.push(`${entryId}: ${cefr.source} does not give ${cefr.level}.`);
        if (cefr.sourceVersion !== source.version) problems.push(`${entryId}: ${cefr.source} version ${cefr.sourceVersion}, the manifest lists ${source.version}.`);
      }
    }
  }
  return problems;
}
