import { GenerationStatus } from '@/components/ui/generation-status';
import { beginPractice } from '@/features/daily/activity';
import type { GrammarSetRecord } from '@ldg/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { useGenerationJob } from '@/lib/use-generation-job';
import { GRAMMAR_TOPIC_LABELS } from './grammar-labels';
import { dueAt, freshChoice, outcome, reviewPath, reviews, updateReview } from './retention';

const date = (time: number) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export function ReviewHistory({ rows, now }: { rows: readonly GrammarSetRecord[]; now: number }) {
  const all = reviews(rows);
  if (!all.length) return null;
  const pending = all.filter(({ review }) => !review.trial?.answer);
  const done = all.filter(({ review }) => review.trial?.answer).reverse();
  return (
    <section className="grid gap-3 rounded-xl border bg-card p-5">
      <h2 className="font-serif text-2xl">Mistake Trainer · Grammar</h2>
      <p className="text-sm text-muted-foreground">
        All dates · First scored round, excluding blanks, then one new question a week later. Older exercises need a new round to schedule a
        review.
      </p>
      <div className="max-h-72 overflow-auto">
        {[...pending, ...done].map(({ row, review }) => (
          <Link key={row.id} to={reviewPath(row)} className="block border-t py-3 text-sm hover:bg-accent">
            <strong className="break-words underline">{row.set.title}</strong> · {row.set.level}
            <p>
              {date(review.startedAt)} · {review.correct}/{review.answered} correct
            </p>
            <p>
              {date(review.trial?.answer?.at ?? dueAt(review))} · {outcome(review, now)}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function WeeklyReview({
  row,
  apply,
}: {
  row: GrammarSetRecord;
  apply: (change: (current: GrammarSetRecord) => GrammarSetRecord, immediate: boolean) => void;
}) {
  const job = useGenerationJob();
  const [unavailable, setUnavailable] = useState(false);
  const [selected, select] = useState<number | null>(null);
  const review = row.retention;
  const trial = review?.trial;
  const [focusRule, setFocusRule] = useState(false);
  const rule = row.set.questions.find((q) => q.id === review?.missedId)?.rule;
  const busy = job.state.phase === 'running';
  const now = Date.now();
  function dispatch(action: Parameters<typeof updateReview>[1]) {
    apply((current) => updateReview(current, action, Date.now()), true);
  }
  async function generate() {
    setUnavailable(false);
    const { level, topic } = row.set;
    const result = await job.start({
      kind: 'grammar',
      topic,
      level,
      questionCount: 4,
      types: ['multiple_choice'],
      focus:
        focusRule && rule
          ? ('Test this rule in a different context. ' + rule).slice(0, 200).trim()
          : 'Use brief everyday situations, each in a different context. Give a clear rule for each answer.',
      avoidTitles: [],
    });
    if (result?.result.kind !== 'grammar') return;
    const question = freshChoice(row.set, result.result.set);
    if (question) dispatch({ kind: 'prepare', question });
    else setUnavailable(true);
  }
  return (
    <section className="mx-auto grid max-w-xl gap-5 rounded-xl border bg-card p-5">
      <p className="text-sm text-muted-foreground">
        {GRAMMAR_TOPIC_LABELS[row.set.topic]} · {row.set.level}
      </p>
      <h1 className="font-serif text-3xl">One week later</h1>
      {!review ? (
        <p>Check an exercise with at least one answer to schedule a review.</p>
      ) : now < dueAt(review) ? (
        <p>Come back on {new Date(dueAt(review)).toLocaleString()} for a new question.</p>
      ) : !trial ? (
        <>
          <p>Try one new question on the same topic. Allow about two minutes.</p>
          <p className="text-sm text-muted-foreground">
            Groq receives the topic and level and generates four questions. One is saved here. Your answers stay on this device.
          </p>
          {rule && (
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={focusRule}
                disabled={busy}
                onChange={(event) => setFocusRule(event.target.checked)}
              />
              Also send the rule from my first missed question to focus the review
            </label>
          )}
          {job.state.phase === 'failed' && <p role="alert">{job.state.message} Your review is still due.</p>}
          {unavailable && <p role="alert">No distinct question found. Try again later.</p>}
          {busy ? (
            <GenerationStatus label="Preparing your review" cancel={job.cancel} />
          ) : (
            <Button onClick={generate}>Generate review</Button>
          )}
        </>
      ) : (
        <>
          <fieldset className="grid gap-2" disabled={!!trial.answer}>
            <legend className="mb-3 text-lg font-medium">{trial.question.prompt}</legend>
            {trial.question.options.map((option, index) => (
              <label key={index} className="flex items-center gap-3 rounded-lg border p-3 has-[:checked]:bg-accent">
                <input type="radio" name="review" checked={(trial.answer?.index ?? selected) === index} onChange={() => { beginPractice(); select(index); }} />
                {option}
              </label>
            ))}
          </fieldset>
          {(trial.helped || trial.answer) && <p className="text-sm">{trial.question.rule}</p>}
          {trial.answer ? (
            <div role="status" className="grid gap-2">
              <strong>{outcome(review, now)}</strong>
              <p>Answer · {trial.question.options[trial.question.correctOptionIndex]}</p>
              <p>{trial.question.explanation}</p>
              <p className="text-sm text-muted-foreground">
                Original round · {review.correct}/{review.answered} correct on {date(review.startedAt)}
              </p>
              <Link className={buttonVariants()} to="/progress">
                View progress
              </Link>
            </div>
          ) : (
            <>
              <Button disabled={selected === null} onClick={() => selected !== null && dispatch({ kind: 'answer', index: selected })}>
                Check answer
              </Button>
              {!trial.helped && (
                <Button variant="secondary" onClick={() => dispatch({ kind: 'hint' })}>
                  Show rule · counts as help
                </Button>
              )}
            </>
          )}
        </>
      )}
      <Link className="text-sm underline" to="/">
        {' '}
        {review && !trial?.answer ? 'Review later' : 'Back to Today'}
      </Link>
      <Link className="text-sm underline" to={reviewPath(row).split('?')[0]!}>
        Original exercise
      </Link>
    </section>
  );
}
