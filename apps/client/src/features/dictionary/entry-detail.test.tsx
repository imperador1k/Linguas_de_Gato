import { DICTIONARY_LIMITS, type DictionaryEnglishIndex, type DictionaryEntry, type DictionaryManifest } from '@ldg/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { beforeAll, describe, expect, it } from 'vitest';
import { fixtureDictionary } from './dictionary-entries.test-helpers';
import { SENSES_SHOWN, consultedSpelling, type ConsultedSpelling, type PortugueseMatch } from './dictionary-view';
import { EntryDetail } from './entry-detail';

/*
 * The entry as the page renders it (static markup, no DOM library): the reader-facing rules of stage 5 on the
 * synthetic fixture. Interaction (search, Enter, focus, retry) is checked in the browser.
 */

let dictionary: { entries: Map<string, DictionaryEntry>; index: DictionaryEnglishIndex; manifest: DictionaryManifest };

beforeAll(async () => {
  dictionary = await fixtureDictionary();
});

function entry(id: string): DictionaryEntry {
  const found = dictionary.entries.get(id);
  if (!found) throw new Error(`No fixture entry ${id}`);
  return found;
}

function render(id: string, consulted: ConsultedSpelling | null = null, match: PortugueseMatch | null = null, shown: DictionaryEntry = entry(id)): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <EntryDetail entry={shown} index={dictionary.index} manifest={dictionary.manifest} consulted={consulted} match={match} linkTo={(entryId) => `?entry=${entryId}`} licenceUrl="/content/dictionary/LICENSE.txt" />
    </MemoryRouter>,
  );
}

/** The text of the markup, tags removed. */
function text(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ');
}

describe('EntryDetail', () => {
  it('numbers the senses, each with its own definition, and keeps long entries short until asked', () => {
    const book = entry('en:book:noun');
    expect(book.senses.length).toBeGreaterThan(SENSES_SHOWN);
    const html = render('en:book:noun');
    expect(html.match(/<li id="sense-/g)).toHaveLength(SENSES_SHOWN);
    expect(text(html)).toContain(`Meanings (${book.senses.length})`);
    expect(text(html)).toContain(`Show all ${book.senses.length} meanings`);
    expect(text(html)).toContain(` 1. `);
    expect(text(html)).toContain(book.senses[0]!.definition);
  });

  it('shows the part of speech, pronunciations with their accent, forms and the other entry of the same word', () => {
    const plain = text(render('en:book:noun'));
    expect(plain).toContain('book noun');
    expect(plain).toMatch(/\/bʊk\/ .*\/bɵk\/ British/);
    expect(plain).toContain('Forms: books (plural)');
    expect(plain).toContain('Also in the dictionary: book (verb)');
  });

  it('writes each transcription once with all its accents, up to the limit of the contract', () => {
    const book = entry('en:book:noun');
    const provenance = { source: 'wiktionary-kaikki' };
    const many = Array.from({ length: DICTIONARY_LIMITS.maxPronunciations - 3 }, (_, number) => ({ ipa: `/b${'ʊ'.repeat(number + 2)}k/`, region: null, provenance }));
    const shown = { ...book, pronunciations: [...(['UK', 'US', 'CA'] as const).map((region) => ({ ipa: '/bʊk/', region, provenance })), ...many] };
    const html = render('en:book:noun', null, null, shown);
    const list = html.slice(html.indexOf('aria-label="Pronunciation"'), html.indexOf('</ul>'));
    expect(text(list)).toContain('/bʊk/ British, American, Canadian');
    expect(list.match(/<li/g)).toHaveLength(DICTIONARY_LIMITS.maxPronunciations - 2);
  });

  it('says where a transcription without a region code is used, so it never reads as the general one', () => {
    const provenance = { source: 'wiktionary-kaikki' };
    const pronunciations = [{ ipa: '/bʊk/', region: 'UK' as const, provenance }, { ipa: '/buːk/', region: null, labels: ['Northern-England', 'dated'], provenance }];
    expect(text(render('en:book:noun', null, null, { ...entry('en:book:noun'), pronunciations }))).toContain('/bʊk/ British /buːk/ Northern England, dated');
  });

  it('labels European Portuguese translations as such and unmarked ones as "Variante não indicada"', () => {
    const html = render('en:breakfast:noun');
    expect(html).toContain('Português europeu');
    expect(html).toContain('Variante não indicada');
    // Unmarked text is tagged as Portuguese in general, never as pt-PT.
    const unmarked = entry('en:breakfast:noun').senses.flatMap((sense) => sense.translations).find((translation) => translation.variety === 'unmarked');
    if (unmarked) expect(html).toMatch(new RegExp(`<span lang="pt"[^>]*>[^<]*${unmarked.text}`));
  });

  it('keeps translations of one sense inside that sense and lists the rest apart, once each', () => {
    const fact = entry('en:fact:noun');
    const html = render('en:fact:noun');
    const senseList = html.slice(html.indexOf('<ol'), html.indexOf('</ol>'));
    const senses = senseList.split('<li id="sense-').slice(1);
    const withFacto = senses.filter((sense) => sense.includes('facto'));
    expect(withFacto).toHaveLength(fact.senses.filter((sense) => sense.translations.some((translation) => translation.text === 'facto')).length);
    const other = text(html.slice(html.indexOf('Other translations')));
    expect(other.match(/facto \(masculine\)/g)).toHaveLength(1);
  });

  it('says which spelling was looked up, without making it a meaning', () => {
    const color = entry('en:color:noun');
    const consulted = consultedSpelling(color, { entryId: color.id, match: 'variant', key: 'colour' });
    const plain = text(render('en:color:noun', consulted));
    expect(plain).toContain('You looked up colour , another spelling of color (Commonwealth, Ireland). The meanings below are those of color.');
    expect(plain).toContain('Also spelled: colour (Commonwealth, Ireland)');
    expect(plain).not.toMatch(/\d+\. [^.]*spelling of color/i);
  });

  it('says which form was looked up', () => {
    const book = entry('en:book:verb');
    const plain = text(render('en:book:verb', consultedSpelling(book, { entryId: book.id, match: 'form', key: 'booked' })));
    expect(plain).toMatch(/You looked up booked , a form of book (\([a-z, -]+\))?\./);
  });

  it('marks phrasal verbs and regional senses', () => {
    expect(text(render('en:look-up:verb'))).toContain('look up verb · phrasal verb');
    const bus = render('en:bus:verb');
    expect(text(bus)).toContain('American');
    // The region's code is not repeated as a tag of its own.
    expect(bus).not.toMatch(/>US</);
  });

  it('shows synonyms and examples where the source has them', () => {
    const html = text(render('en:book:verb'));
    expect(html).toContain('Synonyms:');
    const example = entry('en:book:verb').senses.flatMap((sense) => sense.examples)[0]!;
    expect(html).toContain(example.text.replace(/\s+/g, ' '));
  });

  it('shows no CEFR level', () => {
    for (const id of dictionary.entries.keys()) {
      const plain = text(render(id));
      expect(plain).not.toMatch(/\bCEFR\b|\b[ABC][12]\b/);
    }
  });

  it('credits the source and its licence', () => {
    expect(text(render('en:fact:noun'))).toMatch(/From .*Wiktionary.*, Creative Commons Attribution-ShareAlike 4\.0/);
  });

  it('links each entry to its own Wiktionary page, in a new tab', () => {
    for (const [id, url] of [
      ['en:fact:noun', 'https://en.wiktionary.org/wiki/fact#English'],
      ['en:look-up:verb', 'https://en.wiktionary.org/wiki/look_up#English'],
      ['en:cafe:noun', 'https://en.wiktionary.org/wiki/caf%C3%A9#English'],
    ] as const) {
      const link = render(id).match(/<a [^>]*href="https:\/\/en\.wiktionary\.org[^>]*>/g);
      expect(link, id).toHaveLength(1);
      expect(link![0]).toContain(`href="${url}"`);
      expect(link![0]).toContain('target="_blank"');
      expect(link![0]).toContain('rel="noopener noreferrer"');
    }
    expect(text(render('en:look-up:verb'))).toContain('“ look up ” on Wiktionary (opens in a new tab) (its history lists the authors)');
  });

  it('links the page of the main entry when another spelling was looked up', () => {
    const color = entry('en:color:noun');
    const html = render('en:color:noun', consultedSpelling(color, { entryId: color.id, match: 'variant', key: 'colour' }));
    expect(html).toContain('href="https://en.wiktionary.org/wiki/color#English"');
    expect(html).not.toContain('/wiki/colour');
  });

  it('shows no Wiktionary link when the source page is not known, and still credits the source', () => {
    for (const ref of [undefined, 'C#']) {
      const html = render('en:fact:noun', null, null, { ...entry('en:fact:noun'), provenance: [{ source: 'wiktionary-kaikki', ...(ref ? { ref } : {}) }] });
      expect(html).not.toContain('en.wiktionary.org');
      expect(text(html)).toMatch(/From .*Wiktionary.*, Creative Commons/);
    }
  });

  it('points to the licence file for the changes made', () => {
    expect(render('en:fact:noun')).toMatch(/<a [^>]*href="\/content\/dictionary\/LICENSE\.txt"[^>]*>/);
  });
});

/** The senses of the markup, each from its <li> to the next. */
function senseItems(html: string): string[] {
  return html.slice(html.indexOf('<ol'), html.indexOf('</ol>')).split('<li id="sense-').slice(1);
}

describe('EntryDetail after a Portuguese look-up', () => {
  it('marks the one sense the translation is tied to, and says which', () => {
    const match: PortugueseMatch = { translation: 'facto', variety: 'pt-PT', senses: [{ id: 's3', number: 3 }], inOther: true };
    const html = render('en:fact:noun', null, match);
    const marked = senseItems(html).filter((sense) => sense.includes('data-matched'));
    expect(marked).toHaveLength(1);
    expect(marked[0]).toMatch(/^s3"/);
    expect(text(marked[0]!)).toContain('Matches “facto”');
    expect(marked[0]).toContain('<mark');
    const plain = text(html);
    expect(plain).toContain('You looked up facto ( Português europeu ). It translates fact in meaning 3, marked below. The source also lists it under Other translations.');
    // No sense is announced twice, and no CEFR appears.
    expect(plain).not.toMatch(/(A1|A2|B1|B2|C1|C2)/);
  });

  it('marks every sense of a translation tied to several', () => {
    const match: PortugueseMatch = { translation: 'facto', variety: 'pt-PT', senses: [{ id: 's1', number: 1 }, { id: 's3', number: 3 }], inOther: false };
    const html = render('en:fact:noun', null, match);
    expect(senseItems(html).filter((sense) => sense.includes('data-matched')).map((sense) => sense.slice(0, 3))).toEqual(['s1"', 's3"']);
    expect(text(html)).toContain('It translates fact in meanings 1 and 3, marked below.');
    expect(text(html)).not.toContain('also lists it under Other translations');
  });

  it('marks no sense for a translation not tied to one, says so, and marks it under Other translations', () => {
    const match: PortugueseMatch = { translation: 'cor', variety: 'unmarked', senses: [], inOther: true };
    const html = render('en:color:noun', null, match);
    expect(html).not.toContain('data-matched');
    expect(text(html)).toContain('You looked up cor ( Variante não indicada ). The source lists it for color without tying it to one meaning, so no meaning is marked.');
    const other = html.slice(html.indexOf('Other translations'));
    expect(other).toMatch(/<mark[^>]*>cor/);
    // "cores" is another translation, not the one looked up.
    expect(other).not.toMatch(/<mark[^>]*>cores/);
  });

  it('marks only the translation of the variety looked up', () => {
    const html = render('en:breakfast:verb', null, { translation: 'tomar o pequeno-almoço', variety: 'pt-PT', senses: [{ id: 's1', number: 1 }], inOther: false });
    expect(html.match(/<mark/g)).toHaveLength(1);
    expect(html).toMatch(/<mark[^>]*>tomar o pequeno-almoço/);
    expect(html).not.toMatch(/<mark[^>]*>desjejuar/);
  });

  it('shows a matched sense past the first twelve without asking', () => {
    const book = entry('en:book:noun');
    const last = book.senses.at(-1)!;
    const html = render('en:book:noun', null, { translation: 'livro', variety: 'unmarked', senses: [{ id: last.id, number: book.senses.length }], inOther: true });
    expect(html.match(/<li id="sense-/g)).toHaveLength(book.senses.length);
    expect(html).toContain(`id="sense-${last.id}"`);
    expect(text(html)).not.toContain('Show all');
  });

  it('renders the English → Portuguese entry unchanged when nothing was looked up in Portuguese', () => {
    expect(render('en:fact:noun', null, null)).toBe(render('en:fact:noun'));
    expect(render('en:fact:noun')).not.toContain('<mark');
  });
});

it('links each visible meaning to its own local speaking exercise', async () => {
  const { dictionaryPrompt } = await import('../speaking/dictionary-task');
  const book = entry('en:book:verb');
  const html = render(book.id);
  for (const sense of book.senses.slice(0, SENSES_SHOWN)) {
    expect(html).toContain(`/speaking/practice/dictionary/en%3Abook%3Averb?sense=${sense.id}`);
    const prompt = dictionaryPrompt(book, sense.id);
    expect(prompt).toMatchObject({ title: book.lemma, instructions: sense.definition, level: null });
    expect(prompt?.points.join(' ')).toContain(book.lemma);
  }
  expect(dictionaryPrompt(book, 'unknown')).toBeNull();
});
