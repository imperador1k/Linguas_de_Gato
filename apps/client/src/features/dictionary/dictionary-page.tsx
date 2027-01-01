import { cefrLevels, type DictionaryCefrLayer, searchEnglish, searchPortuguese, type DictionaryEnglishIndex, type DictionaryPortugueseIndex, type EnglishSearchResult, type PortugueseSearchResult } from '@ldg/shared';
import { ArrowLeft, Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { HelpDisclosure } from '@/components/ui/help-disclosure';
import { Notice } from '@/components/ui/notice';
import { TabList, tabPanelProps } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { DEV_BUILD_NOTICE, DEV_MISSING_HINT } from './data/dev-dictionary-source';
import { dictionaryLoader } from './data/dictionary-loader';
import { publicCefrFile, DictionaryLoadError } from './data/dictionary-manifest';
import {
  DIRECTIONS,
  RESULT_LIMIT,
  VARIETY_LABELS,
  backToResults,
  consultedSpelling,
  describeCacheProblem,
  describeLoadProblem,
  kindLabel,
  partOfSpeechLabel,
  placeHref,
  placeParams,
  portugueseMatch,
  readPlace,
  resultSummary,
  senseCountLabel,
  switchDirection,
  type DictionaryPlace,
  type SearchDirection,
} from './dictionary-view';
import { EntryDetail } from './entry-detail';
import { LoadProblem } from './load-problem';
import { SourceCredits } from './source-credits';
import { useDictionaryEntry, useDictionaryIndex, type IndexState } from './use-dictionary';

/*
 * /dictionary: English → Portuguese (stage 5) and Portuguese → English (stage 6), docs/DICTIONARY.md §13–14.
 * The index of the chosen direction loads when the page opens or the direction changes; the shared `searchEnglish`
 * or `searchPortuguese` runs on it as the reader types; opening a result loads only the entries file that holds the
 * English entry. The direction, query and open entry live in the URL (`?dir=pt-en&q=&entry=`), so back, forward,
 * reload and a shared link keep the place.
 */

type SearchResults = { readonly direction: 'en-pt'; readonly results: readonly EnglishSearchResult[] } | { readonly direction: 'pt-en'; readonly results: readonly PortugueseSearchResult[] };

/** Runs the shared search of the index's own direction (the index says which it is). */
function search(index: DictionaryEnglishIndex | DictionaryPortugueseIndex, query: string, levels: Map<string, string[]> | null, level: string): SearchResults {
  const include = ({ entryId }: { entryId: string }) => !level || !levels || (levels.get(entryId) ?? ['Unclassified']).includes(level);
  // Apply the limit after filtering, otherwise common prefixes hide advanced words.
  const limit = level ? index.entries.length : RESULT_LIMIT;
  if (index.direction === 'pt-en') {
    return { direction: 'pt-en', results: searchPortuguese(index, query, { limit }).filter(include).slice(0, RESULT_LIMIT) };
  }
  if (!query) {
    const results = index.entries.map(([entryId, lemma, partOfSpeech, kind, shard, breadth]): EnglishSearchResult => ({
      entryId, lemma, partOfSpeech, kind, shard, breadth, exact: false, key: lemma, match: 'lemma',
    })).filter(include);
    return { direction: 'en-pt', results };
  }
  return { direction: 'en-pt', results: searchEnglish(index, query, { limit }).filter(include).slice(0, RESULT_LIMIT) };
}

function levelMap(layer: DictionaryCefrLayer) {
  return new Map<string, string[]>(layer.entries.map(row => [row.entryId, cefrLevels(row.assessments)]));
}

const ROW = 'flex min-h-11 flex-col justify-center gap-0.5 rounded-md px-3 py-2 transition-colors duration-150 hover:bg-accent/50 motion-reduce:transition-none';

function ResultRow({ result, query, current, onOpen }: { result: EnglishSearchResult; query: string; current: boolean; onOpen: () => void }) {
  const kind = kindLabel(result.kind);
  return (
    <Link to={placeHref({ direction: 'en-pt', query, entryId: result.entryId })} onClick={onOpen} aria-current={current ? 'true' : undefined} className={cn(ROW, current && 'bg-accent')}>
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span lang="en" className="font-serif text-lg leading-snug">
          {result.lemma}
        </span>
        <span className="text-xs text-muted-foreground">{partOfSpeechLabel(result.partOfSpeech)}</span>
        {kind ? <Badge variant="neutral">{kind}</Badge> : null}
      </span>
      {result.match !== 'lemma' ? (
        <span className="text-xs text-muted-foreground">
          {result.match === 'variant' ? 'Spelling' : 'Form'} <span lang="en">“{result.key}”</span>
        </span>
      ) : null}
    </Link>
  );
}

/** A Portuguese result: the translation found, its variety, then the English entry it translates and how many of its senses. */
function PortugueseResultRow({ result, query, current, onOpen }: { result: PortugueseSearchResult; query: string; current: boolean; onOpen: () => void }) {
  const kind = kindLabel(result.kind);
  const variety = VARIETY_LABELS[result.variety];
  return (
    <Link to={placeHref({ direction: 'pt-en', query, entryId: result.entryId })} onClick={onOpen} aria-current={current ? 'true' : undefined} className={cn(ROW, current && 'bg-accent')}>
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span lang={variety.lang} className="font-serif text-lg leading-snug">
          {result.translation}
        </span>
        <span lang="pt-PT" className="text-xs text-muted-foreground">
          {variety.label}
        </span>
      </span>
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
        <span aria-hidden="true" className="text-muted-foreground">
          →
        </span>
        <span className="sr-only">translates </span>
        <span lang="en" className="font-medium">
          {result.lemma}
        </span>
        <span className="text-xs text-muted-foreground">{partOfSpeechLabel(result.partOfSpeech)}</span>
        {kind ? <Badge variant="neutral">{kind}</Badge> : null}
        <span className="text-xs text-muted-foreground">· {senseCountLabel(result.senseIds)}</span>
      </span>
    </Link>
  );
}

function SearchHelp({ direction }: { direction: SearchDirection }) {
  return direction === 'pt-en' ? (
    <>
      Type the start of a Portuguese translation, such as <i lang="pt-PT">comboio</i> or <i lang="pt-PT">ameaçar</i>. Accents are optional: <i lang="pt-PT">ameacar</i> finds{' '}
      <i lang="pt-PT">ameaçar</i>.
    </>
  ) : (
    <>
      Type the start of a word, a form such as <i>went</i>, a spelling such as <i>colour</i>, or a whole expression such as <i>break down</i>.
    </>
  );
}

function AboutDictionary({ state }: { state: IndexState }) {
  const manifest = state.status === 'ready' ? state.loaded.manifest : null;
  return (
    <HelpDisclosure id="dictionary-about" title="About this dictionary">
      <div className="flex max-w-prose flex-col gap-3">
        {manifest ? (
          <p>
            Version {manifest.version}: {manifest.counts.entries.toLocaleString('en-GB')} entries and {manifest.counts.senses.toLocaleString('en-GB')} meanings. Parts of it are downloaded as you look words up
            and kept in this browser for next time, apart from your progress.
          </p>
        ) : null}
        <p>
          English → Portuguese: search by the start of a word, an inflected form (<i>went</i>), another spelling (<i>colour</i>) or a whole expression (<i>break down</i>). Enter opens
          the first result.
        </p>
        <p>
          Portuguese → English: search the Portuguese translations, with or without accents. A result opens the English entry with the meanings that translation belongs to
          marked. When the source lists a translation for the word without tying it to one meaning, no meaning is marked, and the page says so.
        </p>
        <p>
          <span lang="pt-PT" className="font-medium">
            {VARIETY_LABELS['pt-PT'].label}
          </span>
          : a source marks the translation as European Portuguese.{' '}
          <span lang="pt-PT" className="font-medium">
            {VARIETY_LABELS.unmarked.label}
          </span>
          : no source names a variety, so it may not be the usual word in Portugal. Translations a source marks as Brazilian are left out.
        </p>
        {manifest && publicCefrFile(manifest) && <p>Octanove lists levels for a word and its part of speech. Individual meanings can differ. Unclassified means the list has no match.</p>}
        {manifest ? <SourceCredits manifest={manifest} licenceUrl={dictionaryLoader.licenceUrl} /> : null}
      </div>
    </HelpDisclosure>
  );
}

export function DictionaryPage() {
  const [params, setParams] = useSearchParams();
  const place = readPlace(params);
  const { direction, query, entryId } = place;
  const copy = DIRECTIONS[direction];
  const tabsId = useId();
  const [text, setText] = useState(query);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const statusId = useId();
  // Set when the reader opens an entry, so its heading takes focus; a reload or a shared link leaves focus alone.
  const [focusEntry, setFocusEntry] = useState(false);

  const { state: indexState, cacheProblem: indexCacheProblem, retry: retryIndex } = useDictionaryIndex(dictionaryLoader, direction);
  // The index of the direction shown: while another one loads, nothing stale is searched.
  const index = indexState.status === 'ready' && indexState.direction === direction ? indexState.index : null;
  const { state: entryState, cacheProblem: entryCacheProblem, retry: retryEntry } = useDictionaryEntry(dictionaryLoader, index, entryId);

  // Back and forward change the URL: keep the box in step.
  useEffect(() => {
    setText((current) => (current === query ? current : query));
  }, [query]);

  const [levels, setLevels] = useState<Map<string, string[]> | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState('');
  useEffect(() => {
    let active = true;
    setFailed(false);
    void dictionaryLoader.cefr().then(layer => {
      if (active && layer) setLevels(levelMap(layer));
    }, () => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [retry]);
  const level = levels ? selected : '';
  const browse = direction === 'en-pt' && (level === 'C1' || level === 'C2');
  const trimmed = query.trim();
  const found = useMemo<SearchResults | null>(() => (index && (trimmed || browse) ? search(index, trimmed, levels, level) : null), [index, trimmed, levels, level, browse]);
  const results = found?.results ?? [];
  const cacheNote = describeCacheProblem(entryCacheProblem ?? indexCacheProblem);

  function go(next: DictionaryPlace, options?: { replace?: boolean }) {
    setParams(placeParams(next), options);
  }

  function changeQuery(value: string) {
    setText(value);
    // A new query starts a new look-up: the open entry gives way to the results (on phones they share the screen).
    go({ direction, query: value, entryId: null }, { replace: true });
  }

  function changeDirection(next: SearchDirection) {
    if (next !== direction) go(switchDirection(place, next));
  }

  function clear() {
    changeQuery('');
    inputRef.current?.focus();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    // The text typed, not the URL: the router applies a URL change as a transition, so an Enter pressed right after
    // typing could otherwise open the first result of the previous query.
    const typed = text.trim();
    const first = index && typed ? search(index, typed, levels, level).results[0] : undefined;
    if (!first) return;
    setFocusEntry(true);
    go({ direction, query: text, entryId: first.entryId });
  }

  const manifest = indexState.status === 'ready' ? indexState.loaded.manifest : null;
  // No published dictionary is a state of the app, not a failure: say so plainly and offer no search.
  const indexError = indexState.status === 'error' ? indexState.error : null;
  const missing = indexError instanceof DictionaryLoadError && indexError.kind === 'missing';
  // A failure a retry cannot fix (outdated, not publishable, unsupported, invalid) also leaves nothing to search.
  const unusable = indexError !== null && !describeLoadProblem(indexError).retryable;
  const entryOpen = entryId !== null;
  const linkTo = (id: string) => placeHref({ direction, query, entryId: id });
  const openResult = () => setFocusEntry(true);
  const otherDirection: SearchDirection = direction === 'en-pt' ? 'pt-en' : 'en-pt';

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Language" title="Dictionary" description="Find a meaning, save it or practise saying it." className="mb-0 sm:mb-0" />

      {import.meta.env.DEV && manifest && !manifest.release ? (
        <Notice>{DEV_BUILD_NOTICE}</Notice>
      ) : null}
      {missing ? (
        <EmptyState title="The dictionary isn’t available yet.">
          No dictionary is published with this version of the app. Its first release will appear here; your other modules are not affected.
          {import.meta.env.DEV && import.meta.env.VITE_DICTIONARY_PILOT === 'true' ? <span className="mt-2 block">{DEV_MISSING_HINT}</span> : null}
        </EmptyState>
      ) : indexState.status === 'error' ? (
        <LoadProblem error={indexState.error} onRetry={retryIndex} />
      ) : null}
      {cacheNote ? <Notice>{cacheNote}</Notice> : null}

      {unusable ? null : (
        <div className="flex flex-col gap-6">
          <TabList
            idBase={tabsId}
            label="Search direction"
            value={direction}
            onChange={changeDirection}
            items={[
              { value: 'en-pt', label: DIRECTIONS['en-pt'].tab },
              { value: 'pt-en', label: DIRECTIONS['pt-en'].tab },
            ]}
          />
          <div {...tabPanelProps(tabsId, otherDirection)} hidden />
          <div {...tabPanelProps(tabsId, direction)} className="grid gap-8 outline-none lg:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)] lg:gap-10">
            <div className="flex min-w-0 flex-col gap-3">
              {levels && (
                <label className="flex items-center gap-3 text-sm font-medium">
                  CEFR
                  <select className="min-w-0 flex-1 rounded-md border bg-card p-2" value={selected}
                    onChange={event => { setSelected(event.target.value); changeQuery(text); }}>
                    <option value="">All levels</option>
                    <option>C1</option>
                    <option>C2</option>
                    <option>Unclassified</option>
                  </select>
                </label>
              )}
              {failed && <button className="text-sm underline" onClick={() => setRetry(n => n + 1)}>Levels unavailable. Retry</button>}
              <form role="search" onSubmit={submit} className="relative">
                <label htmlFor={inputId} className="sr-only">
                  {copy.label}
                </label>
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  ref={inputRef}
                  id={inputId}
                  type="search"
                  value={text}
                  onChange={(event) => changeQuery(event.target.value)}
                  placeholder={copy.placeholder}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="search"
                  lang={copy.lang}
                  aria-describedby={statusId}
                  className="h-12 w-full min-w-0 rounded-md border border-input bg-card pr-12 pl-10 text-base text-foreground transition-colors duration-150 placeholder:text-muted-foreground/80 hover:border-border-strong focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 focus-visible:outline-none motion-reduce:transition-none [&::-webkit-search-cancel-button]:appearance-none"
                />
                {text ? (
                  <Button variant="ghost" size="icon-sm" className="absolute top-1/2 right-1.5 -translate-y-1/2" aria-label="Clear search" onClick={clear}>
                    <X aria-hidden="true" />
                  </Button>
                ) : null}
              </form>

              {index && !trimmed && !level && !entryOpen && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-muted-foreground">Try</span>
                  {(direction === 'en-pt' ? ['book', 'gloss over', 'nuance'] : ['livro', 'encobrir', 'matiz']).map(word => (
                    <Button key={word} variant="secondary" size="sm" onClick={() => { changeQuery(word); inputRef.current?.focus(); }}>{word}</Button>
                  ))}
                </div>
              )}
              <p id={statusId} role="status" className="min-h-5 text-sm text-muted-foreground">
                {!index && indexState.status !== 'error' ? 'Loading the dictionary…' : index && trimmed ? resultSummary(trimmed, results.length) : browse && found ? `${results.length} entries · Octanove` : null}
              </p>

              {entryOpen ? (
                <Button variant="ghost" size="sm" className="self-start lg:hidden" onClick={() => go(backToResults(place))}>
                  <ArrowLeft aria-hidden="true" />
                  {trimmed ? 'Back to results' : 'Back to search'}
                </Button>
              ) : null}

              {found && found.results.length > 0 ? (
                <ul aria-label="Results" className={cn('flex flex-col gap-0.5', entryOpen && 'max-lg:hidden')}>
                  {found.direction === 'pt-en'
                    ? found.results.map((result) => (
                        <li key={result.entryId} className="relative">
                          {levels?.has(result.entryId) && <span className="ml-3 text-xs font-medium text-brand">{levels.get(result.entryId)?.join(' / ')}</span>}
                          <PortugueseResultRow result={result} query={query} current={result.entryId === entryId} onOpen={openResult} />
                        </li>
                      ))
                    : found.results.map((result) => (
                        <li key={result.entryId} className="relative">
                          {levels?.has(result.entryId) && <span className="ml-3 text-xs font-medium text-brand">{levels.get(result.entryId)?.join(' / ')}</span>}
                          <ResultRow result={result} query={query} current={result.entryId === entryId} onOpen={openResult} />
                        </li>
                      ))}
                </ul>
              ) : null}

              {index && !trimmed && !browse && !entryOpen ? (
                <EmptyState title={copy.emptyTitle} className="lg:hidden">
                  <SearchHelp direction={direction} />
                </EmptyState>
              ) : null}
            </div>

            <div className={cn('min-w-0', !entryOpen && 'max-lg:hidden')}>
              {entryState.status === 'idle' && index ? (
                <EmptyState title={results.length > 0 ? 'Choose a result to see its meanings.' : copy.emptyTitle}>
                  <SearchHelp direction={direction} />
                </EmptyState>
              ) : null}
              {entryState.status === 'loading' ? (
                <p role="status" className="text-sm text-muted-foreground">
                  Loading the entry…
                </p>
              ) : null}
              {entryState.status === 'not-found' ? (
                <EmptyState
                  title="This entry isn’t in the dictionary."
                  action={
                    <Link to={placeHref(backToResults(place))} className="text-sm underline underline-offset-4 hover:text-foreground">
                      Back to search
                    </Link>
                  }
                >
                  The link may come from another version of the dictionary.
                </EmptyState>
              ) : null}
              {entryState.status === 'error' ? <LoadProblem error={entryState.error} onRetry={retryEntry} /> : null}
              {entryState.status === 'ready' && index && manifest ? (
                <EntryDetail
                  entry={entryState.entry}
                  index={index}
                  manifest={manifest}
                  levelLabel={levels ? levels.get(entryState.entry.id)?.join(' / ') ?? 'Unclassified' : null}
                  consulted={found?.direction === 'en-pt' ? consultedSpelling(entryState.entry, found.results.find((result) => result.entryId === entryState.entryId)) : null}
                  match={found?.direction === 'pt-en' ? portugueseMatch(entryState.entry, found.results.find((result) => result.entryId === entryState.entryId)) : null}
                  linkTo={linkTo}
                  licenceUrl={dictionaryLoader.licenceUrl}
                  focusOnShow={focusEntry}
                />
              ) : null}
            </div>
          </div>
        </div>
      )}

      <AboutDictionary state={indexState} />
    </div>
  );
}
