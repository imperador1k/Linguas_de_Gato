import { DICTIONARY_DB_NAME, DICTIONARY_DB_VERSION, upgradeDictionaryDatabase } from './dictionary-cache';
import { openDatabase, requestToPromise } from '@/lib/storage/indexed-db';

/**
 * Synthetic dictionary builds for the loader tests, made from the Python pipeline's committed fixture build
 * (tools/vocabulary-data/tests/fixtures/dictionary/expected: a 16-record sample and synthetic CEFR rows), never from
 * the real pilot. Each build is re-serialised with its own version, sources and checksums.
 */
const PREFIX = '../../../../../../tools/vocabulary-data/tests/fixtures/dictionary/expected/content/dictionary/';
const raw = import.meta.glob<string>('../../../../../../tools/vocabulary-data/tests/fixtures/dictionary/expected/content/dictionary/**/*.json', {
  query: '?raw',
  import: 'default',
  eager: true,
});

// The fixture files are plain JSON documents; tests reshape them freely.
type Json = Record<string, any>;

function fixture(path: string): Json {
  const text = raw[`${PREFIX}${path}`];
  if (text === undefined) throw new Error(`Missing fixture ${path}`);
  return JSON.parse(text) as Json;
}

export const ROOT = '/content/dictionary';
const encoder = new TextEncoder();

async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export interface FixtureBuild {
  readonly manifest: Json;
  /** Served bytes by path relative to ROOT, including `manifest.json`. */
  readonly files: Map<string, Uint8Array>;
}

export interface BuildOptions {
  readonly version?: string;
  /**
   * `none`: no CEFR layer. `public`: only the Octanove source (CC BY-SA). `internal`: CEFR-J (approved_internal)
   * and Octanove, as in a development build.
   */
  readonly cefr?: 'none' | 'public' | 'internal';
  /** Defaults to true unless an internal source is listed. */
  readonly release?: boolean;
  readonly lexicon?: 'public' | 'internal';
}

export async function fixtureBuild(options: BuildOptions = {}): Promise<FixtureBuild> {
  const version = options.version ?? '0.1.0';
  const cefrMode = options.cefr ?? 'none';
  const base = fixture('manifest.json');
  const folder = `en-pt/${version}`;
  const documents = new Map<string, Json>();
  const relocate = (path: string) => path.replace(/^en-pt\/[^/]+\//, `${folder}/`);
  for (const file of [base.files.searchEnglish, base.files.searchPortuguese, ...base.files.entries]) {
    documents.set(relocate(file.path), { ...fixture(file.path), dictionaryVersion: version });
  }
  let sources: Json[] = base.sources.filter((source: Json) => source.layer === 'lexicon').map((source: Json) => ({ ...source, distribution: options.lexicon ?? 'public' }));
  if (cefrMode !== 'none') {
    const layer = fixture(base.files.cefr.path);
    const keep = (source: string) => cefrMode === 'internal' || source === 'octanove-c1c2-1.0';
    sources = [...sources, ...base.sources.filter((source: Json) => source.layer === 'cefr' && keep(source.id))];
    const entries = layer.entries
      .map((item: Json) => ({ ...item, assessments: item.assessments.filter((assessment: Json) => keep(assessment.source)) }))
      .filter((item: Json) => item.assessments.length > 0);
    documents.set(`${folder}/cefr.json`, { ...layer, dictionaryVersion: version, entries });
  }
  const files = new Map<string, Uint8Array>();
  const described = async (path: string) => {
    const bytes = encoder.encode(`${JSON.stringify(documents.get(path))}\n`);
    files.set(path, bytes);
    return { path, bytes: bytes.length, sha256: await sha256(bytes) };
  };
  const manifest: Json = {
    ...base,
    version,
    release: options.release ?? sources.every((source) => source.distribution === 'public'),
    sources,
    files: {
      searchEnglish: await described(`${folder}/search-en.json`),
      searchPortuguese: await described(`${folder}/search-pt.json`),
      entries: await Promise.all(base.files.entries.map((file: Json) => described(relocate(file.path)))),
      cefr: cefrMode === 'none' ? null : await described(`${folder}/cefr.json`),
    },
  };
  files.set('manifest.json', encoder.encode(`${JSON.stringify(manifest, null, 2)}\n`));
  // The parts of the pipeline's LICENSE.txt that depend on the build.
  files.set('LICENSE.txt', encoder.encode([`${manifest.title} ${version}`, '', ...sources.flatMap((source) => [source.attribution, `Changes: ${source.changes}`])].join('\n')));
  return { manifest, files };
}

/**
 * Changes one file's JSON. With `updateManifest`, the manifest gets the new size and sha256, so the file passes the
 * checksum and only its contract can catch the change.
 */
export async function rewrite(build: FixtureBuild, path: string, change: (document: Json) => unknown, updateManifest: boolean): Promise<FixtureBuild> {
  const bytes = encoder.encode(`${JSON.stringify(change(JSON.parse(new TextDecoder().decode(build.files.get(path)))))}\n`);
  const files = new Map(build.files);
  files.set(path, bytes);
  if (!updateManifest) return { manifest: build.manifest, files };
  const describe = async (file: Json) => (file?.path === path ? { path, bytes: bytes.length, sha256: await sha256(bytes) } : file);
  const manifest = {
    ...build.manifest,
    files: {
      searchEnglish: await describe(build.manifest.files.searchEnglish),
      searchPortuguese: await describe(build.manifest.files.searchPortuguese),
      entries: await Promise.all(build.manifest.files.entries.map(describe)),
      cefr: build.manifest.files.cefr === null ? null : await describe(build.manifest.files.cefr),
    },
  };
  files.set('manifest.json', encoder.encode(`${JSON.stringify(manifest, null, 2)}\n`));
  return { manifest, files };
}

/** A static file server for `fetch`, recording every requested path (relative to ROOT). */
export function fakeServer(initial: FixtureBuild) {
  let build = initial;
  let offline = false;
  const statuses = new Map<string, number>();
  const requests: string[] = [];
  const fetchFile = async (input: RequestInfo | URL): Promise<Response> => {
    const path = String(input).slice(ROOT.length + 1);
    requests.push(path);
    if (offline) throw new TypeError('Failed to fetch');
    const status = statuses.get(path);
    if (status !== undefined) return new Response('error', { status });
    const body = build.files.get(path);
    return body ? new Response(body as Uint8Array<ArrayBuffer>, { status: 200, headers: { 'content-type': 'application/json' } }) : new Response('not found', { status: 404 });
  };
  return {
    fetch: fetchFile as typeof fetch,
    requests,
    serve(next: FixtureBuild) {
      build = next;
    },
    setOffline(value: boolean) {
      offline = value;
    },
    setStatus(path: string, status: number | null) {
      if (status === null) statuses.delete(path);
      else statuses.set(path, status);
    },
  };
}

/** Every record of one store of the Dictionary database, read directly (not through the cache class). */
export async function storeRecords(factory: IDBFactory, store: string): Promise<Json[]> {
  const database = await openDatabase({ name: DICTIONARY_DB_NAME, version: DICTIONARY_DB_VERSION, upgrade: upgradeDictionaryDatabase, factory });
  try {
    return (await requestToPromise(database.transaction(store, 'readonly').objectStore(store).getAll())) as Json[];
  } finally {
    database.close();
  }
}
