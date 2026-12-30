import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve, sep } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Local access to the Dictionary pilot for the `vite` dev server only (docs/DICTIONARY.md §13).
 *
 * The pilot is a development build: its manifest lists CEFR-J 1.6, approved for internal use only, so it may never be
 * copied into `public/` or the production bundle. This plugin serves its lexical files from
 * tools/vocabulary-data/output (git-ignored) under a dev-only URL:
 * - `apply: 'serve'`: the plugin does not exist in `vite build`, so no route or file reaches `dist`;
 * - only `manifest.json`, `LICENSE.txt` (the page links to it) and the files that manifest lists, except the CEFR layer, are served: never `cefr.json`,
 *   never another path (no `..`, no other folder, no directory listing);
 * - the client reaches it through `dictionaryLoader`, whose development branch is compiled out of production builds.
 */
export const DEV_DICTIONARY_ROOT = '/__dev/dictionary-pilot';

/** The pilot's static files, relative to the repository root: pilot 04 (0.1.2), built in stage 8 from pilot 03's id registry. */
export const DEV_DICTIONARY_BUILD = 'tools/vocabulary-data/output/dictionary/pilot-04/content/dictionary';

/** The shapes the pipeline writes; anything else is refused before the file system is touched. */
const SERVABLE_SHAPE = /^(?:manifest\.json|LICENSE\.txt|[a-z0-9-]+\/\d+\.\d+\.\d+\/(?:search-en\.json|search-pt\.json|entries\/\d{3}\.json))$/;

interface ManifestFiles {
  readonly files?: {
    readonly searchEnglish?: { readonly path?: unknown };
    readonly searchPortuguese?: { readonly path?: unknown };
    readonly entries?: readonly { readonly path?: unknown }[];
  };
}

/** The lexical files a manifest lists: the indexes and the entries. The CEFR layer is left out on purpose. */
export function lexicalFiles(manifest: unknown): Set<string> {
  const files = (manifest as ManifestFiles | null)?.files;
  const paths = [files?.searchEnglish?.path, files?.searchPortuguese?.path, ...(files?.entries ?? []).map((file) => file.path)];
  return new Set(paths.filter((path): path is string => typeof path === 'string'));
}

/** The requested file relative to the build folder, or null when it may not be served. */
export function servablePath(url: string | undefined, manifest: unknown): string | null {
  let path: string;
  try {
    path = decodeURIComponent(new URL(url ?? '/', 'http://dev.invalid').pathname).replace(/^\/+/, '');
  } catch {
    return null;
  }
  if (!SERVABLE_SHAPE.test(path)) return null;
  if (path === 'manifest.json' || path === 'LICENSE.txt') return path;
  return lexicalFiles(manifest).has(path) ? path : null;
}

function refuse(response: ServerResponse, status: number, message: string): void {
  response.statusCode = status;
  response.setHeader('content-type', 'application/json; charset=utf-8');
  response.setHeader('cache-control', 'no-store');
  response.end(JSON.stringify({ error: { code: status === 404 ? 'NOT_FOUND' : 'METHOD_NOT_ALLOWED', message } }));
}

/** The middleware, mounted at DEV_DICTIONARY_ROOT (connect strips that prefix from `request.url`). */
export function devDictionaryHandler(folder: string) {
  const root = resolve(folder);
  return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    if (request.method !== 'GET' && request.method !== 'HEAD') return refuse(response, 405, 'Read only.');
    let manifest: unknown;
    try {
      manifest = JSON.parse(await readFile(resolve(root, 'manifest.json'), 'utf8'));
    } catch {
      return refuse(response, 404, `No local dictionary build in ${folder}. See docs/DICTIONARY.md §13.`);
    }
    const path = servablePath(request.url, manifest);
    const file = path === null ? null : resolve(root, path);
    if (file === null || !file.startsWith(root + sep)) return refuse(response, 404, 'Not a file of the local dictionary build.');
    let bytes: Buffer;
    try {
      bytes = await readFile(file);
    } catch {
      return refuse(response, 404, 'Not a file of the local dictionary build.');
    }
    response.statusCode = 200;
    response.setHeader('content-type', path === 'LICENSE.txt' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8');
    response.setHeader('content-length', String(bytes.byteLength));
    response.setHeader('cache-control', 'no-store');
    response.setHeader('x-content-type-options', 'nosniff');
    response.end(request.method === 'HEAD' ? undefined : bytes);
  };
}

export function devDictionaryPilot(repositoryRoot: string): Plugin {
  return {
    name: 'ldg-dev-dictionary',
    apply: 'serve',
    configureServer(server) {
      const handle = devDictionaryHandler(resolve(repositoryRoot, DEV_DICTIONARY_BUILD));
      server.middlewares.use(DEV_DICTIONARY_ROOT, (request, response) => {
        void handle(request, response);
      });
    },
  };
}
