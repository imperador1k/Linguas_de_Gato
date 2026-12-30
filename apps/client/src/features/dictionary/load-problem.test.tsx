import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { clearVolatileMedia, setVolatileMedia } from '@/lib/volatile-media';
import { DictionaryLoadError } from './data/dictionary-manifest';
import { LoadProblem } from './load-problem';

const render = (error: unknown) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <LoadProblem error={error} onRetry={() => undefined} />
    </MemoryRouter>,
  );

const buttons = (html: string) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((match) => match[1]!.replace(/<[^>]+>/g, ''));

afterEach(() => clearVolatileMedia('recording'));

describe('LoadProblem', () => {
  it('asks an outdated page to be reloaded, with a button and no retry', () => {
    const html = render(new DictionaryLoadError('outdated', 'newer format'));
    expect(html).toContain('role="alert"');
    expect(html).toContain('This page is older than the dictionary.');
    expect(buttons(html)).toEqual(['Reload the page']);
  });

  it('offers a retry, not a reload, for a network failure', () => {
    expect(buttons(render(new DictionaryLoadError('network', 'offline')))).toEqual(['Try again']);
  });

  it('offers neither for a file that failed its checks', () => {
    expect(buttons(render(new DictionaryLoadError('invalid', 'broken')))).toEqual([]);
  });

  it('says what a reload would lose, and where to keep it', () => {
    setVolatileMedia({ key: 'recording', kind: 'speaking', label: 'My holidays', path: '/speaking/1' });
    const html = render(new DictionaryLoadError('outdated', 'newer format'));
    expect(html).toContain('My holidays');
    expect(html).toContain('href="/speaking/1"');
    expect(buttons(html)).toEqual(['Reload anyway']);
  });
});
