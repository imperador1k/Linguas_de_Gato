import { dictionaryManifestSchema } from '@ldg/shared';
import { describe, expect, it } from 'vitest';
import { fixtureBuild } from './dictionary-fixtures.test-helpers';

/**
 * Guards the app's public files (`apps/client/public`, served and deployed as is) against data that may not be
 * redistributed. The sources come from the pipeline's register (tools/vocabulary-data/sources/manifest.json):
 * anything not `approved` there (CEFR-J 1.6, wordfreq and ESDB are `approved_internal`) must not appear in a public
 * file, and a Dictionary placed there must be a release build listing only `public` sources.
 */
const PUBLIC_PREFIX = '../../../../public/';
const publicFiles = import.meta.glob<string>('../../../../public/**/*', { query: '?raw', import: 'default', eager: true });
const register = JSON.parse(
  Object.values(import.meta.glob<string>('../../../../../../tools/vocabulary-data/sources/manifest.json', { query: '?raw', import: 'default', eager: true }))[0]!,
) as { sources: { id: string; status: string }[] };

const notRedistributable = register.sources.filter((source) => source.status !== 'approved').map((source) => source.id);
const DICTIONARY_FOLDER = 'content/dictionary/';

/** Problems with the files of a public folder, keyed by their path inside it. */
function publicProblems(files: Record<string, string>): string[] {
  const problems: string[] = [];
  for (const [path, text] of Object.entries(files)) {
    for (const id of notRedistributable) if (text.includes(`"${id}"`)) problems.push(`${path} names ${id}, which may not be redistributed.`);
  }
  const dictionary = Object.keys(files).filter((path) => path.startsWith(DICTIONARY_FOLDER));
  if (dictionary.length === 0) return problems;
  const raw = files[`${DICTIONARY_FOLDER}manifest.json`];
  if (raw === undefined) return [...problems, 'Dictionary files without a manifest.'];
  const parsed = dictionaryManifestSchema.safeParse(JSON.parse(raw));
  if (!parsed.success) return [...problems, 'The public Dictionary manifest does not match its contract.'];
  const manifest = parsed.data;
  if (!manifest.release) problems.push('The public Dictionary is a development build.');
  for (const source of manifest.sources) if (source.distribution !== 'public') problems.push(`The public Dictionary lists ${source.id}, which is ${source.distribution}.`);
  const listed = new Set(['manifest.json', 'LICENSE.txt', ...[manifest.files.searchEnglish, manifest.files.searchPortuguese, ...manifest.files.entries, manifest.files.cefr].flatMap((file) => (file ? [file.path] : []))]);
  for (const path of dictionary) if (!listed.has(path.slice(DICTIONARY_FOLDER.length))) problems.push(`${path} is not listed in the manifest.`);
  // The attribution shown in the app sends readers to LICENSE.txt: it must ship, for this version and these sources.
  const licence = files[`${DICTIONARY_FOLDER}LICENSE.txt`];
  if (licence === undefined) problems.push('The public Dictionary has no LICENSE.txt.');
  else {
    if (!licence.replaceAll('\r\n', '\n').startsWith(`${manifest.title} ${manifest.version}\n`)) problems.push('LICENSE.txt is not the one of this version.');
    for (const source of manifest.sources) if (!licence.includes(source.attribution) || !licence.includes(source.changes)) problems.push(`LICENSE.txt does not cover ${source.id}.`);
  }
  return problems;
}

async function asPublicFolder(options: Parameters<typeof fixtureBuild>[0]): Promise<Record<string, string>> {
  const build = await fixtureBuild(options);
  return Object.fromEntries([...build.files].map(([path, bytes]) => [`${DICTIONARY_FOLDER}${path}`, new TextDecoder().decode(bytes)]));
}

describe('public files and source licences', () => {
  it('reads the register, where CEFR-J 1.6 is approved for internal use only', () => {
    expect(register.sources.find((source) => source.id === 'cefr-j-1.6')?.status).toBe('approved_internal');
    expect(notRedistributable).toContain('cefr-j-1.6');
  });

  it('ships no data from a source that may not be redistributed, and no development Dictionary', () => {
    const files = Object.fromEntries(Object.entries(publicFiles).map(([path, text]) => [path.slice(PUBLIC_PREFIX.length), text]));
    expect(Object.keys(files).length).toBeGreaterThan(0);
    expect(publicProblems(files)).toEqual([]);
  });

  it('would refuse the pilot-like development build, a stray CEFR-J file, and accept a public release', async () => {
    expect(publicProblems(await asPublicFolder({ cefr: 'internal' }))).toEqual(
      expect.arrayContaining(['The public Dictionary is a development build.', 'The public Dictionary lists cefr-j-1.6, which is internal.']),
    );
    const release = await asPublicFolder({ cefr: 'public' });
    expect(publicProblems(release)).toEqual([]);
    const licencePath = `${DICTIONARY_FOLDER}LICENSE.txt`;
    expect(publicProblems(Object.fromEntries(Object.entries(release).filter(([path]) => path !== licencePath)))).toEqual(['The public Dictionary has no LICENSE.txt.']);
    expect(publicProblems({ ...release, [licencePath]: 'Another licence' })).toEqual(expect.arrayContaining(['LICENSE.txt is not the one of this version.', 'LICENSE.txt does not cover wiktionary-kaikki.']));
    const stray = { ...release, [`${DICTIONARY_FOLDER}en-pt/0.1.0/cefr-j.json`]: '{"source":"cefr-j-1.6"}' };
    expect(publicProblems(stray)).toEqual([
      `${DICTIONARY_FOLDER}en-pt/0.1.0/cefr-j.json names cefr-j-1.6, which may not be redistributed.`,
      `${DICTIONARY_FOLDER}en-pt/0.1.0/cefr-j.json is not listed in the manifest.`,
    ]);
  });
});
