import { DICTIONARY_FORMAT, DICTIONARY_SCHEMA_VERSION, dictionaryManifestSchema, type DictionaryFile, type DictionaryManifest } from '@ldg/shared';

/**
 * The Dictionary's static files are served with the app under `public/content/dictionary/` (docs/DICTIONARY.md §4):
 * `manifest.json` names the current version and every file with its size and sha256.
 */
export const DICTIONARY_ROOT = '/content/dictionary';

export type DictionaryLoadErrorKind =
  /** No dictionary is published where the app looks for it (no manifest, or the app's page in its place). */
  | 'missing'
  /** The request did not complete (offline, DNS, CORS): worth retrying. */
  | 'network'
  /** The server answered with an error status; 5xx and 429 are worth retrying. */
  | 'http'
  /** The bytes are not the file the manifest describes (size or sha256), or not UTF-8 JSON. */
  | 'corrupt'
  /** The published dictionary uses a newer format than this app reads: a tab opened before a deploy. A reload updates the app. */
  | 'outdated'
  /** The JSON does not match its contract, or disagrees with the manifest. */
  | 'invalid'
  /** The build may not be served publicly: a development build, or data from a source not approved for redistribution. */
  | 'not-publishable'
  /** This browser context cannot verify files (no Web Crypto, e.g. plain http on a LAN address). */
  | 'unsupported';

export class DictionaryLoadError extends Error {
  override readonly name = 'DictionaryLoadError';
  readonly kind: DictionaryLoadErrorKind;
  /** Whether trying again later can succeed without a new deployment. */
  readonly retryable: boolean;

  constructor(kind: DictionaryLoadErrorKind, message: string, options: { retryable?: boolean; cause?: unknown } = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.kind = kind;
    this.retryable = options.retryable ?? kind === 'network';
  }
}

export interface PublicationPolicy {
  /**
   * Accept a development build (`release: false`): only for local work on a build kept outside the app's public files.
   * Even then, data from `internal` sources is never loaded. Ignored outside the Vite dev server: a production bundle
   * refuses development builds whatever the caller asks.
   */
  readonly allowDevelopmentBuild: boolean;
}

/**
 * Whether a manifest declares a later format than this app knows. Only its first two fields are read, because a later
 * format may change all the others: `format` and an integer `schemaVersion` keep their place and meaning in every
 * version (docs/DICTIONARY.md §18). Anything else that fails the contract is damage, not a newer format.
 */
function isNewerFormat(raw: unknown): boolean {
  if (typeof raw !== 'object' || raw === null) return false;
  const { format, schemaVersion } = raw as { format?: unknown; schemaVersion?: unknown };
  return format === DICTIONARY_FORMAT && Number.isInteger(schemaVersion) && (schemaVersion as number) > DICTIONARY_SCHEMA_VERSION;
}

/** The manifest, parsed and checked against the publication policy. Throws a DictionaryLoadError. */
export function parseManifest(raw: unknown, policy: PublicationPolicy): DictionaryManifest {
  if (isNewerFormat(raw)) throw new DictionaryLoadError('outdated', 'The dictionary uses a newer format than this page can read.');
  const parsed = dictionaryManifestSchema.safeParse(raw);
  if (!parsed.success) throw new DictionaryLoadError('invalid', 'The dictionary manifest is damaged and was not used.');
  const manifest = parsed.data;
  // `import.meta.env.DEV` is the constant false in a production build, so this whole exception is compiled out.
  const allowDevelopmentBuild = import.meta.env.DEV && policy.allowDevelopmentBuild;
  if (!manifest.release && !allowDevelopmentBuild) {
    throw new DictionaryLoadError('not-publishable', 'This dictionary is a development build and is not served publicly.');
  }
  // The entries and indexes are the lexicon: they cannot be split from a source that may not be redistributed.
  if (manifest.sources.some((source) => source.layer === 'lexicon' && source.distribution !== 'public')) {
    throw new DictionaryLoadError('not-publishable', 'This dictionary uses a source that may not be redistributed.');
  }
  return manifest;
}

/**
 * The CEFR file, when it may be loaded: it ships in its own file because its sources have their own terms.
 * Null when there is none, or when any of its sources is `internal` (CEFR-J 1.6 is approved for internal use only),
 * so such levels are never fetched nor copied into the browser's storage.
 */
export function publicCefrFile(manifest: DictionaryManifest): DictionaryFile | null {
  const sources = manifest.sources.filter((source) => source.layer === 'cefr');
  if (manifest.files.cefr === null || sources.length === 0 || sources.some((source) => source.distribution !== 'public')) return null;
  return manifest.files.cefr;
}

/** Whether two manifests describe exactly the same files: cached data of one is valid for the other. */
export function sameFiles(a: DictionaryManifest, b: DictionaryManifest): boolean {
  return a.version === b.version && JSON.stringify(a.files) === JSON.stringify(b.files);
}
