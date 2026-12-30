import { describe, expect, it } from 'vitest';
import { wiktionaryPage, wiktionaryPageUrl } from './dictionary-source-page.js';

const page = (path: string) => `https://en.wiktionary.org/wiki/${path}#English`;

describe('wiktionaryPageUrl', () => {
  it.each([
    ['book', 'book'],
    ['look up', 'look_up'],
    ['father-in-law', 'father-in-law'],
    ['vis-à-vis', 'vis-%C3%A0-vis'],
    ['cybercafé', 'cybercaf%C3%A9'],
    ["o'clock", "o'clock"],
    ['e.g.', 'e.g.'],
    ['make love, not war', 'make_love%2C_not_war'],
    ['24/7', '24/7'],
    ['how are you?', 'how_are_you%3F'],
    ['R&B', 'R%26B'],
    ['100%', '100%25'],
    ['Unsupported titles/CS:GO', 'Unsupported_titles/CS:GO'],
    ['Unsupported titles/`num`MeToo', 'Unsupported_titles/%60num%60MeToo'],
  ])('encodes the page title %j', (title, path) => {
    expect(wiktionaryPageUrl(title)).toBe(page(path));
  });

  it('keeps the case of the title: "Polish" and "polish" are two pages', () => {
    expect(wiktionaryPageUrl('Polish')).toBe(page('Polish'));
    expect(wiktionaryPageUrl('polish')).toBe(page('polish'));
  });

  it('gives a URL that parses back to the same title on the same host', () => {
    for (const title of ['look up', 'vis-à-vis', "o'clock", '24/7', 'how are you?', '100%', 'a:b']) {
      const url = new URL(wiktionaryPageUrl(title)!);
      expect([url.origin, url.search, url.hash]).toEqual(['https://en.wiktionary.org', '', '#English']);
      expect(decodeURIComponent(url.pathname).slice('/wiki/'.length).replaceAll('_', ' ')).toBe(title);
    }
  });

  it.each(['', ' ', 'C#', 'a<b', '[sic]', 'a|b', '{x}', 'snake_case', '.', '..', '../x', 'a/../b', 'a/.', '/', '/x', '//evil.example', ':', ':x', 'a\u0000b', 'a\nb', ' book', 'a  b', '%41', '~~~', 'a\uD800', 'é'.repeat(128)])(
    'gives no link for %j, which cannot be a page title',
    (title) => {
      expect(wiktionaryPageUrl(title)).toBeNull();
    },
  );
});

describe('wiktionaryPage', () => {
  it('links the page the entry was built from, not a page guessed from its lemma', () => {
    expect(wiktionaryPage({ provenance: [{ source: 'wiktionary-kaikki', ref: 'color' }] })).toEqual({ title: 'color', url: page('color') });
  });

  it('gives nothing without a page title, or when the record comes from another source', () => {
    expect(wiktionaryPage({ provenance: [{ source: 'wiktionary-kaikki' }] })).toBeNull();
    expect(wiktionaryPage({ provenance: [{ source: 'ldg-author', ref: 'color' }] })).toBeNull();
    expect(wiktionaryPage({ provenance: [{ source: 'wiktionary-kaikki', ref: 'C#' }] })).toBeNull();
  });

  it('finds the Wiktionary record among several', () => {
    expect(wiktionaryPage({ provenance: [{ source: 'other', ref: 'row 3' }, { source: 'wiktionary-kaikki', ref: 'look up' }] })?.title).toBe('look up');
  });
});
