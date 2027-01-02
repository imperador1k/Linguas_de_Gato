import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build, type Rolldown } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';

/*
 * The production bundle, built in memory with the app's own vite.config.ts: no trace of the local Dictionary pilot,
 * of its dev-only route, or of a way round the loader's publication policy, in the code or in the source maps
 * (which ship with the app and carry the original sources).
 */

const CLIENT_ROOT = fileURLToPath(new URL('..', import.meta.url));

interface OutputFile {
  readonly fileName: string;
  readonly text: string;
}

let files: OutputFile[] = [];

beforeAll(async () => {
  // Vitest runs with NODE_ENV=test, which Vite would build as a development bundle (import.meta.env.DEV true).
  const nodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  let result: Awaited<ReturnType<typeof build>>;
  try {
    result = await build({ root: CLIENT_ROOT, configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)), mode: 'production', logLevel: 'silent', build: { write: false } });
  } finally {
    process.env.NODE_ENV = nodeEnv;
  }
  const outputs = (Array.isArray(result) ? result : [result]) as Rolldown.RolldownOutput[];
  files = outputs.flatMap((output) =>
    output.output.flatMap((item): OutputFile[] =>
      item.type === 'chunk'
        ? [
            { fileName: item.fileName, text: item.code },
            { fileName: `${item.fileName}.map`, text: item.map ? JSON.stringify(item.map) : '' },
          ]
        : [{ fileName: item.fileName, text: typeof item.source === 'string' ? item.source : new TextDecoder().decode(item.source) }],
    ),
  );
}, 120_000);

describe('the production build', () => {
  it('ships Milo before startup and keeps the unprefixed blur after CSS optimisation', () => {
    const html = files.find(file => file.fileName === 'index.html')?.text;
    expect(html).toContain('data-milo="idle"');
    expect(html).toContain('role="status"');
    const css = files.filter(file => file.fileName.endsWith('.css')).map(file => file.text).join('');
    expect(css).toMatch(/dialog::backdrop\s*\{(?:[^}]*;)?\s*backdrop-filter:\s*blur/);
  });

  it('has the Dictionary page', () => {
    expect(files.some((file) => /dictionary-page-.*\.js$/.test(file.fileName))).toBe(true);
  });

  it('keeps the released learning content and practice routes when reconciling branches', () => {
    const content = (name: string) => JSON.parse(readFileSync(fileURLToPath(new URL('../public/content/' + name, import.meta.url)), 'utf8'));
    const manifest = content('dictionary/manifest.json');
    expect(manifest.counts.entries).toBeGreaterThanOrEqual(10_000);
    expect(content('dictionary/' + manifest.files.cefr.path)).toBeTruthy();
    expect(content('vocabulary/index.json').packs).toContainEqual(expect.objectContaining({ id: 'en-advanced-discussion' }));
    expect(content('vocabulary/en/advanced-discussion.json')).toBeTruthy();
    for (const route of ['watch-page', 'voice-chat-page', 'grammar-lab-page', 'vocabulary-page']) {
      expect(files.some(file => file.fileName.includes(route + '-') && file.fileName.endsWith('.js'))).toBe(true);
    }
  });

  it('holds no pilot trace in code or source maps, and what it ships under public/ is a release Dictionary', () => {
    // Public files are copied to the output folder outside the bundle, so they are read from disk here.
    expect(files.filter((file) => file.fileName.startsWith('content/dictionary'))).toEqual([]);
    const manifest = JSON.parse(readFileSync(fileURLToPath(new URL('../public/content/dictionary/manifest.json', import.meta.url)), 'utf8')) as { release: boolean };
    expect(manifest.release).toBe(true);
    for (const marker of ['__dev/dictionary-pilot', 'dictionary-pilot', 'vocabulary-data', 'pilot-02', 'pilot-03', 'pilot-04', 'release-check', 'cefr-j-1.6', 'allowDevelopmentBuild: true']) {
      const found = files.filter((file) => file.text.includes(marker)).map((file) => file.fileName);
      expect(found, marker).toEqual([]);
    }
  });

  it('leaves the dev-only module out: it is no source of any chunk', () => {
    const sources = files
      .filter((file) => file.fileName.endsWith('.map') && file.text)
      .flatMap((file) => (JSON.parse(file.text) as { sources: string[] }).sources);
    expect(sources.some((source) => source.endsWith('dictionary-loader.ts'))).toBe(true);
    expect(sources.filter((source) => /dev-dictionary-source|\/dev\//.test(source))).toEqual([]);
  });

  it('cannot accept a development build: the policy exception is compiled out', () => {
    const code = files.filter((file) => file.fileName.endsWith('.js')).map((file) => file.text);
    const loader = code.filter((text) => text.includes('This dictionary is a development build'));
    expect(loader).toHaveLength(1);
    // The only mention left is the public policy's own `false`; nothing reads it or sets it to true.
    expect(loader[0]!.match(/allowDevelopmentBuild[^,;)}]*/g)).toEqual(['allowDevelopmentBuild:!1']);
    expect(code.join('\n')).not.toMatch(/allowDevelopmentBuild\s*:\s*(?:!0|true)/);
  });
});
