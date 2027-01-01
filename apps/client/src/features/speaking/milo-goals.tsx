import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { type CallRequest, type CallReview, type MiloTarget } from '@ldg/shared';
import { Button, buttonVariants } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { vocabularyStorage } from '../vocabulary/storage/vocabulary-repository';
import { forget, recordResult, remember, savedGoals, type SavedGoal } from './milo-memory';

const date = (time: number) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export function GoalPicker({ start }: { start: (goal: SavedGoal) => void }) {
  const storage = vocabularyStorage.use();
  const [goals, setGoals] = useState<SavedGoal[]>([]);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState('');
  useEffect(() => {
    if (!storage?.persistent) return;
    let active = true;
    void storage.repository.entries.list().then(entries => {
      if (active) setGoals(savedGoals(entries));
    }, () => { if (active) setError('Could not load your goals. You can still chat.'); });
    return () => { active = false; };
  }, [storage]);

  if (error) return <Notice role="alert">{error}</Notice>;
  if (!storage || !goals.length) return null;
  const due = goals.filter(goal => goal.schedule.dueAt <= Date.now());
  return (
    <details className="min-w-0 rounded-xl border p-3 text-sm" open={due.length > 0}>
      <summary className="cursor-pointer font-semibold">Saved goals · {due.length ? due.length + ' due' : goals.length}</summary>
      <p className="my-2 text-muted-foreground">Start with a goal to share its title with Groq. A regular chat skips saved goals.</p>
      <ul className="grid max-h-64 gap-3 overflow-auto">
        {goals.map(goal => (
          <li key={goal.id} className="grid min-w-0 gap-2 border-t pt-3">
            <p className="break-words font-medium">{goal.focus}</p>
            <p className="text-xs text-muted-foreground">{goal.kind === 'phrase' ? 'Expression' : 'Grammar'} · Due {date(goal.schedule.dueAt)}</p>
            {removing === goal.id ? <>
              <p>Remove this goal and its results? The vocabulary card stays.</p>
              <div className="flex gap-2">
                <Button size="sm" variant="destructive" onClick={async () => {
                  try {
                    await forget(storage.repository, goal);
                    setGoals(items => items.filter(item => item.id !== goal.id));
                  } catch { setError('Could not remove this goal.'); }
                }}>Remove goal</Button>
                <Button size="sm" variant="ghost" onClick={() => setRemoving('')}>Cancel</Button>
              </div>
            </> : <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => start(goal)}>Start with goal</Button>
              <Button size="sm" variant="ghost" onClick={() => setRemoving(goal.id)}>Forget</Button>
            </div>}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function RememberGoal({ review, suggestedGrammar }: { review: CallReview; suggestedGrammar?: string }) {
  const storage = vocabularyStorage.use();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const grammar = suggestedGrammar ?? review.notes.find(note => note.kind === 'correction' && note.grammar)?.grammar;
  const [useGrammar, setUseGrammar] = useState(Boolean(suggestedGrammar));
  const target: MiloTarget = useGrammar && grammar ? { kind: 'grammar', focus: grammar } : { kind: 'phrase', focus: review.phrase };
  if (!storage) return null;
  if (!storage.persistent) return <Notice>Saving goals needs local storage.</Notice>;
  if (saved) return <p role="status" className="text-sm">Goal saved · Available in your next conversation.</p>;
  return (
    <details className="rounded-xl border bg-card p-4 text-sm">
      <summary className="cursor-pointer font-semibold">Remember for next time</summary>
      <div className="mt-3 grid gap-3">
        <p>Save the expression, translation and example in My Vocabulary on this device. New goals return in three days. No chat or audio is saved.</p>
        {grammar && <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" checked={useGrammar} disabled={saving} onChange={event => setUseGrammar(event.target.checked)} />
          Use this grammar goal · {grammar}
        </label>}
        <p>Goal · <strong>{target.focus}</strong></p>
        <Button className="justify-self-start" variant="secondary" disabled={saving} onClick={async () => {
          setSaving(true);
          try { setSaved((await remember(storage.repository, review, target)).id); }
          catch (e) { setError(e instanceof Error ? e.message : 'Could not save your goal.'); }
          finally { setSaving(false); }
        }}>Save goal &amp; expression</Button>
        {error && <Notice role="alert">{error}</Notice>}
      </div>
    </details>
  );
}

export function GoalResult({ goal, review, next, onSaved, level }: {
  level: CallRequest['level'];
  goal: SavedGoal; review: CallReview; next: number | null; onSaved: (time: number) => void;
}) {
  const storage = vocabularyStorage.use();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const check = review.assessment;
  return (
    <article className="grid min-w-0 gap-2 rounded-xl border bg-card p-4 text-sm">
      <h2 className="font-semibold">Your goal · {goal.focus}</h2>
      {next && <p role="status">Result saved · Next practice {date(next)}</p>}
      {check && check.result !== 'unseen' ? <>
        <blockquote>“{check.evidence}”</blockquote>
        <p lang="pt-PT">{check.feedback}</p>
        <p>Milo’s suggestion · {check.result === 'used' ? 'Used in context' : 'Try again tomorrow'}</p>
        {!next && <Button variant="secondary" className="justify-self-start" disabled={!storage?.persistent || saving} onClick={async () => {
          if (!storage || check.result === 'unseen') return;
          setSaving(true);
          try { onSaved(await recordResult(storage.repository, goal, check.result)); }
          catch { setError('Could not save. This goal may have changed or already been reviewed.'); }
          finally { setSaving(false); }
        }}>Save result to Progress</Button>}
        {error && <Notice role="alert">{error}</Notice>}
      </> : !next && <p>No clear attempt in the latest replies. Keep chatting and try the goal in a new sentence.</p>}
      {goal.kind === 'grammar' && check?.result === 'retry' &&
        <Link className={buttonVariants({ variant: 'secondary', className: 'justify-self-start' })}
          to="/grammar" state={{ miloFocus: goal.focus, level }}>End chat &amp; practise grammar{(level === 'A1' || level === 'A2') && ' (B1)'}</Link>}
    </article>
  );
}
