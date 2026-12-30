import type { DictionaryEnglishIndex, DictionaryEntry, DictionaryManifest } from '@ldg/shared';
import { fakeServer, fixtureBuild } from './data/dictionary-fixtures.test-helpers';
import { createDictionaryLoader } from './data/dictionary-loader';

/** Every entry of the synthetic fixture build, with its index and manifest, for the rendering tests. */
export async function fixtureDictionary(): Promise<{ entries: Map<string, DictionaryEntry>; index: DictionaryEnglishIndex; manifest: DictionaryManifest }> {
  const server = fakeServer(await fixtureBuild());
  const loader = createDictionaryLoader({ fetch: server.fetch, openCache: async () => null });
  const { manifest } = await loader.manifest();
  const index = await loader.englishIndex();
  const entries = new Map<string, DictionaryEntry>();
  for (let position = 0; position < manifest.files.entries.length; position += 1) {
    for (const entry of (await loader.shard(position)).entries) entries.set(entry.id, entry);
  }
  return { entries, index, manifest };
}
