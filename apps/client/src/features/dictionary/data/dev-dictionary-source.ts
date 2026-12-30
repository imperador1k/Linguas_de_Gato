import type { DictionaryLoaderOptions } from './dictionary-loader';

/*
 * Dev server only (`vite`): the local Dictionary pilot, served by the `ldg-dev-dictionary` plugin
 * (apps/client/dev/dictionary-pilot.ts) from the pipeline's git-ignored output, never from `public/`.
 *
 * Everything that names the pilot lives here, and is used only behind `import.meta.env.DEV`. A production build
 * replaces that with `false`, so this module is dropped from the bundle and from its source maps
 * (dev/production-build.test.ts checks both). Even if it were not, `parseManifest` ignores the development policy
 * outside the dev server.
 */

/** The plugin's URL (DEV_DICTIONARY_ROOT) and the policy for a development build; internal sources stay unloaded. */
export const DEV_DICTIONARY_OPTIONS: DictionaryLoaderOptions = { root: '/__dev/dictionary-pilot', policy: { allowDevelopmentBuild: true } };

export const DEV_BUILD_NOTICE = 'Development build: the local pilot from tools/vocabulary-data/output, for this computer only. Its CEFR layer is not loaded.';

export const DEV_MISSING_HINT = 'Development: no local pilot build was found. Build it first (docs/DICTIONARY.md §13).';
