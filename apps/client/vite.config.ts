import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MiloSplash } from './src/components/layout/milo-splash.tsx';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { devDictionaryPilot } from './dev/dictionary-pilot.ts';

const API_TARGET = 'http://127.0.0.1:3001';
const REPOSITORY_ROOT = fileURLToPath(new URL('../..', import.meta.url));

/**
 * Stale-version detection: every production build gets an id, stamped into the
 * bundle and written to `dist/version.json`, which the running client compares
 * against when the tab regains focus (see src/lib/version-check.ts).
 */
function versionFile(buildId: string): Plugin {
  return {
    name: 'ldg-version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: `${JSON.stringify({ buildId })}\n` });
    },
  };
}

export default defineConfig(({ command }) => {
  const buildId = command === 'build' ? new Date().toISOString() : 'dev';
  return {
    // devDictionaryPilot applies to the dev server only (apply: 'serve'); see dev/dictionary-pilot.ts.
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'ldg-initial-screen',
        transformIndexHtml(html) {
          return html.replace(
            '<div id="root"></div>',
            () => '<div id="root">' + renderToStaticMarkup(createElement(MiloSplash)) + '</div>',
          );
        },
      },
      versionFile(buildId),
      devDictionaryPilot(REPOSITORY_ROOT),
    ],
    define: {
      __APP_BUILD_ID__: JSON.stringify(buildId),
    },
    resolve: {
      alias: {
        '@ldg/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)),
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      fs: {
        // Vite's defaults, plus the vocabulary pipeline: its sources and builds (CEFR-J among them) are not app files,
        // so /@fs/ must not reach them. The local dictionary pilot is served only through devDictionaryPilot.
        deny: [
          '.env',
          '.env.*',
          '*.{crt,pem,key,p12,pfx,cer,der}',
          '.npmrc',
          '.yarnrc.yml',
          '**/.git/**',
          '**/tools/vocabulary-data/**',
        ],
      },
      proxy: {
        '/api': { target: API_TARGET },
      },
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
      proxy: {
        '/api': { target: API_TARGET },
      },
    },
    build: {
      sourcemap: true,
    },
  };
});
