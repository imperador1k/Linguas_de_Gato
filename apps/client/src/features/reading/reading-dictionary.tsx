import { searchEnglish } from '@ldg/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { dictionaryLoader } from '../dictionary/data/dictionary-loader';
import { partOfSpeechLabel } from '../dictionary/dictionary-view';
import { SaveMeaningButton } from '../dictionary/save-meaning-button';
import { useDictionaryEntry, useDictionaryIndex } from '../dictionary/use-dictionary';

export function ReadingDictionary({ query, sentence, textId }: { query: string; sentence: string; textId: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const index = useDictionaryIndex(dictionaryLoader, 'en-pt');
  const ready = index.state.status === 'ready' ? index.state : null;
  const matches = ready?.index.direction === 'en-pt' ? searchEnglish(ready.index, query).filter(hit => hit.exact) : [];
  const id = selected ?? matches[0]?.entryId ?? null;
  const { state, retry } = useDictionaryEntry(dictionaryLoader, ready?.index ?? null, id);
  const entry = state.status === 'ready' && state.entryId === id ? state.entry : null;
  const [expanded, setExpanded] = useState(false);
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border p-3 text-sm" aria-label="Dictionary meanings">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Dictionary</h3>
        <Link className="text-brand underline" to={`/dictionary?q=${encodeURIComponent(query)}${id ? '&entry=' + encodeURIComponent(id) : ''}`}>Open dictionary</Link>
      </div>
      {index.state.status === 'error' || state.status === 'error' || state.status === 'not-found' ? (
        <p>Dictionary unavailable. <button className="underline" onClick={ready ? retry : index.retry}>Retry</button></p>
      ) : ready && !matches.length ? <p>No exact match. Try a shorter phrase or ask for an explanation below.</p> : !entry || !ready ? (
        <p role="status">Looking up the selection…</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {matches.map(hit => (
              <button key={hit.entryId} aria-pressed={id === hit.entryId} className="rounded-md border px-2 py-1 aria-pressed:bg-brand-subtle"
                onClick={() => { setSelected(hit.entryId); setExpanded(false); }}>
                {hit.lemma} · {partOfSpeechLabel(hit.partOfSpeech)}
              </button>
            ))}
          </div>
          <p className="text-muted-foreground">Choose the meaning that fits your sentence.</p>
          {entry.senses.slice(0, expanded ? undefined : 3).map((sense, i) => (
            <div className="grid min-w-0 gap-2" key={entry.id + sense.id}>
              <p>{i + 1}. {sense.definition}</p>
              <SaveMeaningButton manifest={ready.loaded.manifest} entry={entry} sense={sense} reading={{ textId, sentence }} />
            </div>
          ))}
          {entry.senses.length > 3 && <button className="self-start underline" onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Show fewer meanings' : `Show all ${entry.senses.length} meanings`}
          </button>}
          <a className="text-xs text-muted-foreground underline" href="/content/dictionary/LICENSE.txt" target="_blank" rel="noreferrer">Wiktionary contributors · {ready.loaded.manifest.licence.id}</a>
        </>
      )}
    </section>
  );
}
