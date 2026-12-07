import type { VocabularyRepository } from '../storage/vocabulary-repository';
import { refreshLibraryWords } from '../trainer/trainer-service';
import { loadPack, loadPackIndex } from './pack-loader';

/*
 * Runs `refreshLibraryWords` once per repository and page session, before a
 * vocabulary page reads the collection. Packs only change with a new app
 * version, so once is enough; a failure (offline, damaged pack) is logged and
 * retried on the next visit, and the page carries on with the stored text.
 */
const done = new WeakMap<VocabularyRepository, Promise<void>>();

export function ensureLibraryWordsCurrent(repository: VocabularyRepository): Promise<void> {
  let pending = done.get(repository);
  if (!pending) {
    pending = refreshLibraryWords(repository, { loadIndex: loadPackIndex, loadPack }).then(
      () => undefined,
      (caught: unknown) => {
        done.delete(repository);
        console.warn('Could not update library words to the current pack.', caught);
      },
    );
    done.set(repository, pending);
  }
  return pending;
}
