import { SaveMeaningButton } from './save-meaning-button';
import { wiktionaryPage, type DictionaryEntry, type DictionaryManifest, type DictionarySense, type TranslationVariety } from '@ldg/shared';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { cn } from '@/lib/utils';
import {
  REGION_LABELS,
  SENSES_SHOWN,
  VARIETY_LABELS,
  byVariety,
  entrySources,
  homonyms,
  isLookedUp,
  kindLabel,
  meaningNumbers,
  otherTranslations,
  partOfSpeechLabel,
  pronunciationGroups,
  relatedGroups,
  spellingPlaces,
  translationText,
  type ConsultedSpelling,
  type IndexEntries,
  type PortugueseMatch,
  type VarietyGroup,
} from './dictionary-view';

/** A form's grammatical labels, when few enough to help: "went" carries seven (every person of the past). */
function formLabels(labels: readonly string[]): string | null {
  return labels.length > 0 && labels.length <= 3 ? labels.join(', ') : null;
}

const HEADING = 'mb-2 text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase';
const LINK = 'rounded-sm underline decoration-border-strong underline-offset-4 hover:decoration-foreground';

const MARK = 'rounded-sm bg-brand-subtle px-0.5 font-medium text-foreground underline decoration-brand decoration-2 underline-offset-4';

/** A translation as written with its labels; the one the reader looked up is marked, in text as well as colour. */
function TranslationText({ translation, match }: { translation: { readonly text: string; readonly labels: readonly string[]; readonly variety: TranslationVariety }; match: PortugueseMatch | null }) {
  if (!isLookedUp(match, translation)) return <>{translationText(translation)}</>;
  return (
    <mark className={MARK}>
      {translationText(translation)}
      <span className="sr-only"> (the translation you looked up)</span>
    </mark>
  );
}

/** One group of translations under its variety's name, in Portuguese; unmarked ones never read as European Portuguese. */
function VarietyLine<T extends { readonly text: string; readonly labels: readonly string[]; readonly variety: TranslationVariety }>({ group, match }: { group: VarietyGroup<T>; match: PortugueseMatch | null }) {
  const variety = VARIETY_LABELS[group.variety];
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <span lang="pt-PT" className="shrink-0 text-xs font-medium text-muted-foreground">
        {variety.label}:
      </span>
      <span lang={variety.lang} className="text-[0.9375rem]">
        {group.items.some((item) => isLookedUp(match, item))
          ? group.items.map((item, position) => (
              <span key={`${position}-${item.text}`}>
                {position > 0 ? ' · ' : null}
                <TranslationText translation={item} match={match} />
              </span>
            ))
          : group.items.map(translationText).join(' · ')}
      </span>
    </p>
  );
}

function WordList({ label, words }: { label: string; words: readonly string[] }) {
  if (words.length === 0) return null;
  return (
    <p className="text-sm">
      <span className="text-muted-foreground">{label}: </span>
      {words.join(', ')}
    </p>
  );
}

function SenseItem({ entry, manifest, sense, number, match, focusRef }: { entry: DictionaryEntry; manifest: DictionaryManifest; sense: DictionarySense; number: number; match: PortugueseMatch | null; focusRef?: (element: HTMLLIElement | null) => void }) {
  const matched = match?.senses.some((candidate) => candidate.id === sense.id) ?? false;
  const translations = byVariety(sense.translations);
  // A register can also be one of the labels ("informal"), and the region's code ("US") too: each tag once.
  const labels = sense.labels.filter((label) => label !== sense.region);
  const tags = [...new Set([sense.region ? REGION_LABELS[sense.region] : null, sense.register, ...labels].filter((tag): tag is string => Boolean(tag)))];
  return (
    <li
      id={`sense-${sense.id}`}
      ref={focusRef}
      tabIndex={matched ? -1 : undefined}
      data-matched={matched || undefined}
      className={cn(
        'grid scroll-mt-6 grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2 py-5 first:pt-0 focus-visible:outline-none',
        // An inset bar, not a border: the list's dividers stay their own colour.
        matched && '-mx-3 rounded-md bg-brand-subtle/40 px-3 shadow-[inset_2px_0_0_var(--color-brand)] first:pt-5',
      )}
    >
      <span className="pt-0.5 font-mono text-sm text-muted-foreground">{number}.</span>
      <div className="flex flex-col gap-2.5">
        {matched && match ? (
          <p className="text-xs font-medium text-brand">
            Matches <span lang={VARIETY_LABELS[match.variety].lang}>“{match.translation}”</span>
          </p>
        ) : null}
        {tags.length > 0 ? (
          <ul aria-label="Usage" className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <li key={tag}>
                <Badge variant="outline">{tag}</Badge>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="text-[1.0625rem] leading-relaxed">{sense.definition}</p>
        {translations.length > 0 ? (
          <div className="flex flex-col gap-1">
            {translations.map((group) => (
              <VarietyLine key={group.variety} group={group} match={match} />
            ))}
          </div>
        ) : null}
        {sense.examples.length > 0 ? (
          <ul aria-label="Examples" className="flex flex-col gap-2 border-l-2 border-border pl-3.5">
            {sense.examples.map((example, position) => (
              <li key={`${position}-${example.text}`} className="flex flex-col gap-0.5">
                <span lang="en" className="font-serif text-[1.0625rem] leading-relaxed">
                  {example.text}
                </span>
                {example.translation ? (
                  <span className="text-sm text-muted-foreground">
                    <span lang={VARIETY_LABELS[example.translation.variety].lang}>{example.translation.text}</span>{' '}
                    <span lang="pt-PT" className="text-xs">
                      ({VARIETY_LABELS[example.translation.variety].label})
                    </span>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        <WordList label="Synonyms" words={sense.synonyms} />
        <WordList label="Antonyms" words={sense.antonyms} />
        <Link className={cn(LINK, 'inline-flex min-h-10 items-center text-sm font-medium text-brand')}
          to={`/speaking/practice/dictionary/${encodeURIComponent(entry.id)}?sense=${encodeURIComponent(sense.id)}`}
          aria-label={`Practise speaking with ${entry.lemma} · ${sense.definition}`}>
          Practise speaking · 1 min
        </Link>
        <SaveMeaningButton key={entry.id + sense.id} entry={entry} manifest={manifest} sense={sense} />
      </div>
    </li>
  );
}

export interface EntryDetailProps {
  readonly entry: DictionaryEntry;
  readonly index: IndexEntries;
  readonly manifest: DictionaryManifest;
  /** English → Portuguese: the spelling or form the reader searched for, when it was not the lemma. */
  readonly consulted: ConsultedSpelling | null;
  /** Portuguese → English: the translation looked up and the senses it is tied to, which are marked. */
  readonly match?: PortugueseMatch | null;
  /** The link that opens another entry, keeping the search. */
  readonly linkTo: (entryId: string) => string;
  /** The licence file of the dictionary version shown. */
  readonly licenceUrl: string;
  /**
   * Move focus when shown (after the reader opened the entry), so it is announced: to the first matched sense when a
   * Portuguese look-up names one, otherwise to the heading.
   */
  readonly focusOnShow?: boolean;
  readonly levelLabel?: string | null;
}

/**
 * One dictionary entry: the word, its spellings and pronunciations, then each sense on its own with only the
 * translations tied to it. Translations the source did not tie to a sense are listed apart, with its glosses.
 */
export function EntryDetail({ entry, levelLabel, index, manifest, consulted, match = null, linkTo, licenceUrl, focusOnShow = false }: EntryDetailProps) {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstMatchRef = useRef<HTMLLIElement | null>(null);
  const [showAll, setShowAll] = useState(false);
  const sensesId = useId();
  const firstMatch = match?.senses[0]?.id ?? null;

  useEffect(() => {
    setShowAll(false);
    if (!focusOnShow) return;
    (firstMatchRef.current ?? headingRef.current)?.focus();
  }, [entry.id, focusOnShow, firstMatch]);

  const kind = kindLabel(entry.kind);
  const others = otherTranslations(entry);
  const otherGroups = byVariety(others);
  const sameLemma = homonyms(index, entry);
  const related = relatedGroups(index, entry);
  const sources = entrySources(manifest, entry);
  const page = wiktionaryPage(entry);
  // A matched sense past the first twelve is never hidden behind "Show all".
  const matchBeyondFold = match?.senses.some((sense) => sense.number > SENSES_SHOWN) ?? false;
  const senses = showAll || matchBeyondFold ? entry.senses : entry.senses.slice(0, SENSES_SHOWN);
  const hidden = entry.senses.length - senses.length;

  return (
    <article aria-labelledby={headingId} className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id={headingId} ref={headingRef} tabIndex={-1} lang="en" className="rounded-sm font-serif text-[2rem] leading-tight tracking-[-0.01em] focus-visible:outline-none sm:text-[2.5rem]">
            {entry.lemma}
          </h2>
          <span className="text-sm text-muted-foreground">
            {partOfSpeechLabel(entry.partOfSpeech)}
            {kind ? ` · ${kind}` : null}
          </span>
        </div>
        {levelLabel && <p className="text-sm text-muted-foreground">CEFR · {levelLabel} · Octanove</p>}
        {entry.pronunciations.length > 0 ? (
          <ul aria-label="Pronunciation" className="flex flex-wrap gap-x-4 gap-y-1">
            {pronunciationGroups(entry.pronunciations).map(({ ipa, accents }) => (
              <li key={ipa} className="text-[0.9375rem]">
                <span className="font-serif">{ipa}</span>
                {accents.length > 0 ? <span className="ml-1.5 text-xs text-muted-foreground">{accents.join(', ')}</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
        {entry.variants.length > 0 ? (
          <p className="text-sm">
            <span className="text-muted-foreground">Also spelled: </span>
            {entry.variants.map((variant, position) => {
              const places = spellingPlaces(variant);
              return (
                <span key={`${position}-${variant.text}`}>
                  {position > 0 ? ', ' : null}
                  <span lang="en" className="font-medium">
                    {variant.text}
                  </span>
                  {places ? <span className="text-muted-foreground"> ({places})</span> : null}
                </span>
              );
            })}
          </p>
        ) : null}
        {entry.forms.length > 0 ? (
          <p className="text-sm">
            <span className="text-muted-foreground">Forms: </span>
            {entry.forms.map((form, position) => {
              const labels = formLabels(form.labels);
              return (
                <span key={`${position}-${form.text}`}>
                  {position > 0 ? ', ' : null}
                  <span lang="en">{form.text}</span>
                  {labels ? <span className="text-muted-foreground"> ({labels})</span> : null}
                </span>
              );
            })}
          </p>
        ) : null}
        {sameLemma.length > 0 ? (
          <p className="text-sm">
            <span className="text-muted-foreground">Also in the dictionary: </span>
            {sameLemma.map((row, position) => (
              <span key={row.entryId}>
                {position > 0 ? ', ' : null}
                <Link to={linkTo(row.entryId)} className={LINK}>
                  {row.lemma} ({partOfSpeechLabel(row.partOfSpeech)})
                </Link>
              </span>
            ))}
          </p>
        ) : null}
      </header>

      {consulted ? (
        <Notice>
          {consulted.kind === 'variant' ? (
            <>
              You looked up <strong lang="en">{consulted.text}</strong>, another spelling of <strong lang="en">{entry.lemma}</strong>
              {spellingPlaces(consulted) ? ` (${spellingPlaces(consulted)})` : null}. The meanings below are those of {entry.lemma}.
            </>
          ) : (
            <>
              You looked up <strong lang="en">{consulted.text}</strong>, a form of <strong lang="en">{entry.lemma}</strong>
              {formLabels(consulted.labels) ? ` (${formLabels(consulted.labels)})` : null}.
            </>
          )}
        </Notice>
      ) : null}

      {match ? (
        <Notice>
          You looked up <strong lang={VARIETY_LABELS[match.variety].lang}>{match.translation}</strong> (<span lang="pt-PT">{VARIETY_LABELS[match.variety].label}</span>).{' '}
          {match.senses.length > 0 ? (
            <>
              It translates <strong lang="en">{entry.lemma}</strong> in {meaningNumbers(match.senses)}, marked below.
              {match.inOther ? ' The source also lists it under Other translations.' : null}
            </>
          ) : (
            <>
              The source lists it for <strong lang="en">{entry.lemma}</strong> without tying it to one meaning, so no meaning is marked. It is under Other translations, with
              the source’s glosses.
            </>
          )}
        </Notice>
      ) : null}

      <section aria-labelledby={`${headingId}-senses`}>
        <h3 id={`${headingId}-senses`} className={HEADING}>
          {entry.senses.length === 1 ? 'Meaning' : `Meanings (${entry.senses.length})`}
        </h3>
        <ol id={sensesId} className="flex flex-col divide-y">
          {senses.map((sense, position) => (
            <SenseItem
              entry={entry}
              manifest={manifest}
              key={sense.id}
              sense={sense}
              number={position + 1}
              match={match}
              focusRef={
                sense.id === firstMatch
                  ? (element) => {
                      firstMatchRef.current = element;
                    }
                  : undefined
              }
            />
          ))}
        </ol>
        {!matchBeyondFold && (hidden > 0 || showAll) ? (
          <Button variant="secondary" size="sm" className="mt-2" aria-expanded={showAll} aria-controls={sensesId} onClick={() => setShowAll((value) => !value)}>
            {showAll ? `Show the first ${SENSES_SHOWN} meanings` : `Show all ${entry.senses.length} meanings`}
          </Button>
        ) : null}
      </section>

      {otherGroups.length > 0 ? (
        <section aria-labelledby={`${headingId}-other`} className="flex flex-col gap-3">
          <div>
            <h3 id={`${headingId}-other`} className={HEADING}>
              Other translations
            </h3>
            <p className="text-sm text-muted-foreground">The source lists these for the word without tying them to one meaning. Its own glosses say where each one applies.</p>
          </div>
          {otherGroups.map((group) => (
            <div key={group.variety} className="flex flex-col gap-1.5">
              <p lang="pt-PT" className="text-xs font-medium text-muted-foreground">
                {VARIETY_LABELS[group.variety].label}
              </p>
              <ul className="flex flex-col gap-1.5">
                {group.items.map((item, position) => (
                  <li key={`${position}-${item.text}`} className="text-[0.9375rem]">
                    <span lang={VARIETY_LABELS[item.variety].lang} className="font-medium">
                      <TranslationText translation={item} match={match} />
                    </span>
                    {item.glosses.length > 0 ? <span className="text-sm text-muted-foreground"> — {item.glosses.join('; ')}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ) : null}

      {related.length > 0 ? (
        <section aria-labelledby={`${headingId}-related`} className="flex flex-col gap-2">
          <h3 id={`${headingId}-related`} className={HEADING}>
            Related
          </h3>
          {related.map((group) => (
            <p key={group.label} className="text-sm">
              <span className="text-muted-foreground">{group.label}: </span>
              {group.rows.map((row, position) => (
                <span key={row.entryId}>
                  {position > 0 ? ', ' : null}
                  <Link to={linkTo(row.entryId)} className={LINK}>
                    {row.lemma}
                  </Link>
                </span>
              ))}
            </p>
          ))}
        </section>
      ) : null}

      {sources.length > 0 ? (
        <footer className="flex flex-col gap-1 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
          {page ? (
            <p>
              Original page:{' '}
              <a href={page.url} target="_blank" rel="noopener noreferrer" className={LINK}>
                “<span lang="en">{page.title}</span>” on Wiktionary<span className="sr-only"> (opens in a new tab)</span>
              </a>{' '}
              (its history lists the authors).
            </p>
          ) : null}
          {sources.map((source) => (
            <p key={source.id}>
              From {source.name},{' '}
              {source.licence.url ? (
                <a href={source.licence.url} target="_blank" rel="noreferrer" className={LINK}>
                  {source.licence.name}
                </a>
              ) : (
                source.licence.name
              )}
              , adapted:{' '}
              <a href={licenceUrl} target="_blank" rel="noreferrer" className={LINK}>
                licence and changes
              </a>
              .
            </p>
          ))}
        </footer>
      ) : null}
    </article>
  );
}
