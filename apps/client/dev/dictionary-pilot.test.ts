import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEV_DICTIONARY_BUILD, DEV_DICTIONARY_ROOT, devDictionaryHandler, devDictionaryPilot, lexicalFiles, servablePath } from './dictionary-pilot';

/*
 * The dev-only access to the local pilot: it exists only for `vite` (serve), serves only the lexical files the
 * pilot's manifest lists, and never the CEFR layer or any other path. Uses a synthetic folder, not the pilot.
 */

const MANIFEST = {
  release: false,
  files: {
    searchEnglish: { path: 'en-pt/0.1.0/search-en.json' },
    searchPortuguese: { path: 'en-pt/0.1.0/search-pt.json' },
    entries: [{ path: 'en-pt/0.1.0/entries/000.json' }],
    cefr: { path: 'en-pt/0.1.0/cefr.json' },
  },
};

describe('servablePath', () => {
  it('allows the manifest and the lexical files it lists', () => {
    expect(servablePath('/manifest.json', MANIFEST)).toBe('manifest.json');
    expect(servablePath('/LICENSE.txt', MANIFEST)).toBe('LICENSE.txt');
    expect(servablePath('/en-pt/0.1.0/search-en.json', MANIFEST)).toBe('en-pt/0.1.0/search-en.json');
    expect(servablePath('/en-pt/0.1.0/entries/000.json?x=1', MANIFEST)).toBe('en-pt/0.1.0/entries/000.json');
    expect([...lexicalFiles(MANIFEST)]).not.toContain('en-pt/0.1.0/cefr.json');
  });

  it('refuses the CEFR layer, unlisted files and every other path', () => {
    for (const url of [
      '/en-pt/0.1.0/cefr.json',
      '/en-pt/0.1.0/entries/001.json',
      '/en-pt/LICENSE.txt',
      '/en-pt/0.1.0/LICENSE.txt',
      '/license.txt',
      '/',
      '/en-pt/0.1.0/',
      '/../../../package.json',
      '/en-pt/0.1.0/../../../../.env',
      '/%2e%2e/%2e%2e/apps/server/.env',
      '/en-pt%2f0.1.0%2fcefr.json',
      '/en-pt/0.1.0/entries/000.json/../../cefr.json',
      '//etc/passwd',
      '/C:/Windows/win.ini',
    ]) {
      expect(servablePath(url, MANIFEST), url).toBeNull();
    }
  });
});

describe('devDictionaryHandler', () => {
  let folder: string;
  let server: Server;
  let base: string;

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'ldg-dev-dictionary-'));
    await mkdir(join(folder, 'en-pt/0.1.0/entries'), { recursive: true });
    await writeFile(join(folder, 'manifest.json'), JSON.stringify(MANIFEST));
    await writeFile(join(folder, 'LICENSE.txt'), 'English–Portuguese Dictionary 0.1.0\n');
    await writeFile(join(folder, 'en-pt/0.1.0/search-en.json'), '{"index":true}');
    await writeFile(join(folder, 'en-pt/0.1.0/entries/000.json'), '{"entries":[]}');
    await writeFile(join(folder, 'en-pt/0.1.0/cefr.json'), '{"internal":true}');
    const handle = devDictionaryHandler(folder);
    const missing = devDictionaryHandler(join(folder, 'no-build-here'));
    server = createServer((request, response) => {
      const url = request.url ?? '/';
      if (url.startsWith('/missing')) {
        request.url = url.slice('/missing'.length);
        void missing(request, response);
      } else void handle(request, response);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(folder, { recursive: true, force: true });
  });

  it('serves a listed file as JSON, uncached', async () => {
    const response = await fetch(`${base}/en-pt/0.1.0/search-en.json`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.text()).toBe('{"index":true}');
  });

  it('serves the licence file as text, so its link works in development too', async () => {
    const response = await fetch(`${base}/LICENSE.txt`);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).toBe('English–Portuguese Dictionary 0.1.0\n');
  });

  it('never serves the CEFR layer, even though the file is there', async () => {
    const response = await fetch(`${base}/en-pt/0.1.0/cefr.json`);
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain('internal');
  });

  it('is read only', async () => {
    expect((await fetch(`${base}/manifest.json`, { method: 'POST' })).status).toBe(405);
  });

  it('answers 404 when there is no local build, which the page reports as no dictionary', async () => {
    expect((await fetch(`${base}/missing/manifest.json`)).status).toBe(404);
  });
});

describe('devDictionaryPilot', () => {
  it('exists only on the dev server, never in a production build', () => {
    const plugin = devDictionaryPilot('/repo');
    expect(plugin.apply).toBe('serve');
    expect(plugin.name).toBe('ldg-dev-dictionary');
  });

  it('serves the git-ignored pipeline output, not a public folder', async () => {
    expect(DEV_DICTIONARY_BUILD).toMatch(/^tools\/vocabulary-data\/output\//);
    expect(DEV_DICTIONARY_BUILD).not.toMatch(/(^|\/)public(\/|$)/);
    const ignore = await readFile(new URL('../../../tools/vocabulary-data/.gitignore', import.meta.url), 'utf8').catch(() => '');
    const rootIgnore = await readFile(new URL('../../../.gitignore', import.meta.url), 'utf8');
    expect(`${ignore}\n${rootIgnore}`).toMatch(/output/);
  });

  it('is the root the client loader uses in development', async () => {
    const source = await readFile(new URL('../src/features/dictionary/data/dev-dictionary-source.ts', import.meta.url), 'utf8');
    expect(source).toContain(`root: '${DEV_DICTIONARY_ROOT}'`);
  });
});
