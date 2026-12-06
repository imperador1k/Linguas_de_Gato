import { entryModes, type PackEntry, vocabularyPackIndexSchema, vocabularyPackSchema } from '@ldg/shared';
import { describe, expect, it } from 'vitest';

/**
 * The static content shipped with the app, validated as it is on disk. Read
 * through Vite's glob import in the test only; the app itself fetches these
 * files at run time and never bundles them.
 */
const PREFIX = '../../../../public/content/vocabulary/';
const files = import.meta.glob<unknown>('../../../../public/content/vocabulary/**/*.json', { eager: true, import: 'default' });
const readJson = (path: string): unknown => files[`${PREFIX}${path}`];
const index = vocabularyPackIndexSchema.parse(readJson('index.json'));

/** The lemma, its listed forms and variants: everything that counts as "the word itself". */
const writtenForms = (entry: PackEntry): string[] => [entry.lemma, ...Object.values(entry.forms), ...entry.variants].map((value) => value.toLowerCase());
const escape = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Whole-word (or whole-phrase) match, so "borrower" does not count as "borrow". */
const mentions = (text: string, phrase: string): boolean => new RegExp(`(?<![\\w'-])${escape(phrase)}(?![\\w'-])`, 'i').test(text);

/** Entry ids of Core English B1–B2 0.1.0 (the draft); all have sense s1, argue and raise also s2. */
const CORE_0_1_0 = [
  'en:actually:adverb', 'en:currently:adverb', 'en:eventually:adverb', 'en:pretend:verb', 'en:intend:verb', 'en:attend:verb', 'en:assist:verb',
  'en:sensible:adjective', 'en:sensitive:adjective', 'en:realise:verb', 'en:achieve:verb', 'en:avoid:verb', 'en:borrow:verb', 'en:lend:verb',
  'en:remind:verb', 'en:complain:verb', 'en:argue:verb', 'en:raise:verb', 'en:struggle:verb', 'en:look-forward-to:verb', 'en:get-used-to:verb',
  'en:deal-with:verb', 'en:figure-out:verb', 'en:turn-down:verb', 'en:put-off:verb', 'en:come-up-with:verb', 'en:rely-on:verb',
  'en:take-into-account:verb', 'en:although:conjunction', 'en:however:adverb', 'en:whereas:conjunction', 'en:despite:preposition',
  'en:unless:conjunction', 'en:issue:noun', 'en:approach:noun', 'en:challenge:noun', 'en:opportunity:noun', 'en:skill:noun',
  'en:requirement:noun', 'en:outcome:noun', 'en:commute:noun', 'en:scenery:noun', 'en:aware:adjective', 'en:likely:adjective',
  'en:worth:adjective', 'en:fair:adjective', 'en:tough:adjective', 'en:affordable:adjective', 'en:available:adjective',
];

describe('shipped vocabulary packs', () => {
  it('lists every pack file in the catalogue, and nothing else', () => {
    const packFiles = Object.keys(files)
      .map((file) => file.slice(PREFIX.length))
      .filter((file) => file !== 'index.json')
      .sort();
    expect(index.packs.map((pack) => pack.path).sort()).toEqual(packFiles);
  });

  for (const summary of index.packs) {
    describe(summary.path, () => {
      const pack = vocabularyPackSchema.parse(readJson(summary.path));

      it('matches its catalogue entry', () => {
        expect(pack).toMatchObject({ id: summary.id, version: summary.version, language: summary.language, title: summary.title, demo: summary.demo });
        expect(pack.entries).toHaveLength(summary.entryCount);
      });

      it('gives every entry at least one exercise mode', () => {
        expect(pack.entries.filter((entry) => entryModes(entry).length === 0).map((entry) => entry.id)).toEqual([]);
      });

      it('has one entry per lemma and part of speech', () => {
        const keys = pack.entries.map((entry) => `${entry.lemma}|${entry.partOfSpeech}`);
        expect(new Set(keys).size).toBe(keys.length);
      });

      it('asks context sentences only for forms the entry lists', () => {
        const unlisted = pack.entries.flatMap((entry) => {
          const known = new Set([entry.lemma, ...Object.values(entry.forms), ...entry.variants].map((value) => value.toLowerCase()));
          return entry.senses.flatMap((sense) => sense.contexts.filter((example) => !known.has(example.answer.toLowerCase())).map((example) => `${entry.id}/${example.id}: ${example.answer}`));
        });
        expect(unlisted).toEqual([]);
      });

      it('never lists the expected answer again as an alternative', () => {
        const repeated = pack.entries.flatMap((entry) => entry.senses.flatMap((sense) => sense.contexts.filter((example) => example.accepted.some((value) => value.toLowerCase() === example.answer.toLowerCase())).map((example) => example.id)));
        expect(repeated).toEqual([]);
      });

      it('names its CEFR and frequency sources and licence', () => {
        const sources = new Set(pack.sources.map((source) => source.id));
        expect(pack.entries.every((entry) => entry.cefr === null || sources.has(entry.cefr.source))).toBe(true);
        expect(pack.entries.every((entry) => entry.frequency === null || sources.has(entry.frequency.source))).toBe(true);
        expect(pack.licence.attribution.length).toBeGreaterThan(0);
      });

      // Recognition mode compares the learner's Portuguese with these strings as written.
      it('writes every pt-PT translation as a typeable answer, without brackets or slashes', () => {
        const untypeable = pack.entries.flatMap((entry) => entry.senses.flatMap((sense) => (sense.translations['pt-PT'] ?? []).filter((text) => /[()[\]/;…]/.test(text)).map((text) => `${entry.id}/${sense.id}: ${text}`)));
        expect(untypeable).toEqual([]);
      });

      it('never accepts the word itself as an alternative', () => {
        const repeated = pack.entries.flatMap((entry) => {
          const written = new Set(writtenForms(entry));
          return entry.senses.flatMap((sense) => sense.accepted.filter((value) => written.has(value.toLowerCase())).map((value) => `${entry.id}/${sense.id}: ${value}`));
        });
        expect(repeated).toEqual([]);
      });

      if (!pack.demo) {
        // Stricter rules for reviewed content (the demonstration pack predates them).
        it('gives every sense a pt-PT translation, a definition and a context sentence', () => {
          const incomplete = pack.entries.flatMap((entry) => entry.senses.filter((sense) => !sense.translations['pt-PT']?.length || !sense.definition || sense.contexts.length === 0).map((sense) => `${entry.id}/${sense.id}`));
          expect(incomplete).toEqual([]);
          expect(pack.entries.filter((entry) => entry.cefr === null).map((entry) => entry.id)).toEqual([]);
        });

        // In Definition mode the definition is the prompt.
        it('never gives the answer away in a definition', () => {
          const leaks = pack.entries.flatMap((entry) =>
            entry.senses.flatMap((sense) => {
              const answers = [...writtenForms(entry), ...sense.accepted.map((value) => value.toLowerCase())];
              return answers.filter((answer) => sense.definition !== null && mentions(sense.definition, answer)).map((answer) => `${entry.id}/${sense.id}: ${answer}`);
            }),
          );
          expect(leaks).toEqual([]);
        });

        // Spelling prompts list the translations: two senses that start the same way would be indistinguishable.
        it('starts every sense with a different pt-PT translation', () => {
          const firsts = pack.entries.flatMap((entry) => entry.senses.map((sense) => (sense.translations['pt-PT']?.[0] ?? '').toLowerCase()));
          expect(firsts.filter((text, position) => firsts.indexOf(text) !== position)).toEqual([]);
        });

        it('keeps definitions and sentences short enough to read at a glance', () => {
          const long = pack.entries.flatMap((entry) =>
            entry.senses.flatMap((sense) => [
              ...((sense.definition?.length ?? 0) > 200 ? [`${entry.id}/${sense.id}: definition`] : []),
              ...sense.contexts.filter((example) => example.sentence.length > 160).map((example) => `${entry.id}/${example.id}`),
            ]),
          );
          expect(long).toEqual([]);
        });
      }
    });
  }

  // Learners' progress (library senses, review schedule, attempts) points at
  // entry and sense ids, so a new version of a pack must keep every one it shipped.
  it('keeps every entry and sense that Core English B1–B2 0.1.0 shipped', () => {
    const core = vocabularyPackSchema.parse(readJson('en/core-b1-b2.json'));
    const senses = new Map(core.entries.map((entry) => [entry.id, entry.senses.map((sense) => sense.id)]));
    const missing = CORE_0_1_0.flatMap((id) => {
      const expected = id === 'en:argue:verb' || id === 'en:raise:verb' ? ['s1', 's2'] : ['s1'];
      const present = senses.get(id) ?? [];
      return expected.filter((sense) => !present.includes(sense)).map((sense) => `${id}/${sense}`);
    });
    expect(missing).toEqual([]);
  });

  // Content grows by small, reviewed sets built with tools/vocabulary-data
  // (build-pack), not bulk imports. Only packs listed here have passed that
  // review; anything else must say what it is in its title.
  it('ships only reviewed packs, demonstration packs or packs marked as drafts, in small sets', () => {
    const reviewed = new Set(['en-core-b1-b2']);
    expect(index.packs.filter((pack) => !pack.demo && !reviewed.has(pack.id) && !pack.title.includes('(draft)')).map((pack) => pack.id)).toEqual([]);
    expect(index.packs.filter((pack) => reviewed.has(pack.id) && pack.title.includes('(draft)')).map((pack) => pack.id)).toEqual([]);
    expect(index.packs.reduce((sum, pack) => sum + pack.entryCount, 0)).toBeLessThanOrEqual(400);
  });
});
