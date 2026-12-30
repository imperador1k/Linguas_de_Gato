import type { DictionaryEntry } from '../contracts/dictionary.js';

/** The register's id for the English Wiktionary as extracted by Kaikki; its `provenance.ref` is a page title. */
const WIKTIONARY_SOURCE = 'wiktionary-kaikki';
const WIKTIONARY_PAGES = 'https://en.wiktionary.org/wiki/';
const MAX_TITLE_BYTES = 255;

/**
 * What MediaWiki refuses in a page title (Manual:Page title): reserved and control characters, a percent escape, a
 * leading colon, three tildes, edge or repeated spaces. Wiktionary files such words under "Unsupported titles/…",
 * which the pipeline records as the page; any other text like that names no page, so there is no safe link. An
 * underscore is how a URL writes a space.
 */
const NOT_A_TITLE = /[#<>[\]|{}_\u0000-\u001f\u007f]|%[0-9a-f]{2}|^[:/]|~{3}|^\s|\s$|\s\s/i;

/**
 * The address of an English Wiktionary page, at its English section, or null when the text cannot be a page title.
 * Case and accents are kept: "Polish" and "polish" are different pages.
 */
export function wiktionaryPageUrl(title: string): string | null {
  if (title === '' || NOT_A_TITLE.test(title)) return null;
  // A browser would resolve "." and ".." segments to another page.
  if (title.split('/').some((segment) => segment === '.' || segment === '..')) return null;
  if (new TextEncoder().encode(title).length > MAX_TITLE_BYTES) return null;
  try {
    // Slashes and colons are part of the title ("24/7") and stay readable, as Wiktionary's own links write them.
    const path = encodeURIComponent(title.replaceAll(' ', '_')).replaceAll('%2F', '/').replaceAll('%3A', ':');
    return `${WIKTIONARY_PAGES}${path}#English`;
  } catch {
    // Half of a surrogate pair: damaged text, not a title.
    return null;
  }
}

export interface SourcePage {
  readonly title: string;
  readonly url: string;
}

/**
 * The Wiktionary page an entry was built from, as its provenance records it; null when the entry comes from another
 * source, names no page, or names one that cannot be linked safely. Never guessed from the lemma.
 */
export function wiktionaryPage(entry: Pick<DictionaryEntry, 'provenance'>): SourcePage | null {
  for (const { source, ref } of entry.provenance) {
    const url = source === WIKTIONARY_SOURCE && ref !== undefined ? wiktionaryPageUrl(ref) : null;
    if (url !== null && ref !== undefined) return { title: ref, url };
  }
  return null;
}
