import type { DictionaryManifest } from '@ldg/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { fixtureDictionary } from './dictionary-entries.test-helpers';
import { SourceCredits } from './source-credits';

/* The attribution under "About this dictionary", on the synthetic fixture: its text comes from the published manifest. */

let manifest: DictionaryManifest;

beforeAll(async () => {
  ({ manifest } = await fixtureDictionary());
});

const render = () => renderToStaticMarkup(<SourceCredits manifest={manifest} licenceUrl="/content/dictionary/LICENSE.txt" />);

describe('SourceCredits', () => {
  it('shows the attribution of the version loaded, complete and as its source asks for it', () => {
    const source = manifest.sources[0]!;
    const plain = render()
      .replace(/<[^>]+>/g, '')
      .replace(/&#x27;/g, "'");
    expect(plain).toContain(source.attribution);
    expect(plain).toContain('Wiktionary contributors');
    expect(plain).toContain('Tatu Ylonen');
    expect(plain).toContain('LICENSE.txt');
    expect(plain).not.toContain('docs/');
  });

  it('links the source, the licence and the licence file that ships with the data', () => {
    const links = [...render().matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
    expect(links).toEqual([manifest.sources[0]!.url, 'https://creativecommons.org/licenses/by-sa/4.0/', '/content/dictionary/LICENSE.txt']);
  });
});
