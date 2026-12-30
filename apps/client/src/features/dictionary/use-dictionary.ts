import type { DictionaryEnglishIndex, DictionaryEntry, DictionaryPortugueseIndex } from '@ldg/shared';
import { useCallback, useEffect, useState } from 'react';
import type { StorageError } from '@/lib/storage/indexed-db';
import type { DictionaryLoader, LoadedManifest } from './data/dictionary-loader';
import { findIndexRow, type IndexEntries, type IndexRow, type SearchDirection } from './dictionary-view';

export type IndexState =
  | { readonly status: 'loading' }
  | {
      readonly status: 'ready';
      readonly direction: SearchDirection;
      /** The index of the direction asked for: English keys for en-pt, Portuguese translations for pt-en. */
      readonly index: DictionaryEnglishIndex | DictionaryPortugueseIndex;
      readonly loaded: LoadedManifest;
    }
  | { readonly status: 'error'; readonly error: unknown };

export type EntryState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading'; readonly entryId: string }
  | { readonly status: 'ready'; readonly entryId: string; readonly entry: DictionaryEntry; readonly row: IndexRow }
  | { readonly status: 'not-found'; readonly entryId: string }
  | { readonly status: 'error'; readonly entryId: string; readonly error: unknown };

/**
 * The search index of one direction, loaded when the page opens or the direction changes: search runs on it as the
 * reader types. Only that direction's index is fetched; the loader keeps each in memory and in IndexedDB, so
 * switching back or coming back to the page costs no download. `retry` loads again after a failure (the loader
 * forgets failed loads).
 */
export function useDictionaryIndex(
  loader: DictionaryLoader,
  direction: SearchDirection,
): { state: IndexState; cacheProblem: StorageError | null; retry: () => void } {
  const [state, setState] = useState<IndexState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [cacheProblem, setCacheProblem] = useState<StorageError | null>(null);

  useEffect(() => {
    let current = true;
    setState({ status: 'loading' });
    const loadIndex = direction === 'pt-en' ? loader.portugueseIndex() : loader.englishIndex();
    Promise.all([loader.manifest(), loadIndex]).then(
      ([loaded, index]) => {
        if (!current) return;
        setState({ status: 'ready', direction, index, loaded });
        setCacheProblem(loader.cacheProblem());
      },
      (error: unknown) => {
        if (current) setState({ status: 'error', error });
      },
    );
    return () => {
      current = false;
    };
  }, [loader, direction, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { state, cacheProblem, retry };
}

/**
 * One entry, loading only the entries file that holds it (its shard, from the index row; both indexes share the
 * entries table). An id the index does not know, or a file that does not hold it, is `not-found`, not an error.
 */
export function useDictionaryEntry(
  loader: DictionaryLoader,
  index: IndexEntries | null,
  entryId: string | null,
): { state: EntryState; cacheProblem: StorageError | null; retry: () => void } {
  const [state, setState] = useState<EntryState>({ status: 'idle' });
  const [attempt, setAttempt] = useState(0);
  const [cacheProblem, setCacheProblem] = useState<StorageError | null>(null);

  useEffect(() => {
    if (!index || !entryId) {
      setState({ status: 'idle' });
      return;
    }
    const row = findIndexRow(index, entryId);
    if (!row) {
      setState({ status: 'not-found', entryId });
      return;
    }
    let current = true;
    setState({ status: 'loading', entryId });
    loader.entry({ entryId, shard: row.shard }).then(
      (entry) => {
        if (!current) return;
        setState(entry ? { status: 'ready', entryId, entry, row } : { status: 'not-found', entryId });
        setCacheProblem(loader.cacheProblem());
      },
      (error: unknown) => {
        if (current) setState({ status: 'error', entryId, error });
      },
    );
    return () => {
      current = false;
    };
  }, [loader, index, entryId, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { state, cacheProblem, retry };
}
