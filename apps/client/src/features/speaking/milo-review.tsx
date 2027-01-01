import { CoachingResult } from './coaching';
import type { MiloTarget } from '@ldg/shared';
import { RememberGoal, GoalResult } from './milo-goals';
import type { SavedGoal } from './milo-memory';
import type { CallRequest, CallReview } from '@ldg/shared';
import { ArrowRight, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChatCat } from './chat-cat';

export function MiloReview({ coaching, review, count, resume, finish, listen, goal, next, onSaved, level }: {
  level: CallRequest['level'];
  coaching: MiloTarget | null;
  goal: SavedGoal | null;
  next: number | null;
  onSaved: (time: number) => void;
  review: CallReview;
  count: number;
  resume: (practise: boolean) => void;
  finish: () => void;
  listen?: (text: string) => void;
}) {
  return (
    <section className="grid min-w-0 gap-4 break-words">
      <div className="flex items-center gap-3">
        <ChatCat />
        <div>
          <h1 className="font-serif text-3xl">Review with Milo</h1>
          <p className="text-sm text-muted-foreground">Based on your last {count === 1 ? 'reply' : count + ' replies'}. Text only.</p>
        </div>
      </div>
      {coaching && <CoachingResult target={coaching} review={review} />}
      {goal && <GoalResult level={level} goal={goal} next={next} onSaved={onSaved} review={review} />}
      {review.notes.map((note, index) => (
        <article className="grid min-w-0 gap-2 rounded-2xl border bg-card p-5" key={index}>
          <h2 className="text-xs font-semibold tracking-widest text-brand uppercase">
            {note.kind === 'correction' ? 'Correction' : 'Another way to say it'}
          </h2>
          <blockquote className="text-sm text-muted-foreground">You said “{note.quote}”</blockquote>
          <details>
            <summary className="cursor-pointer font-medium">Try saying it again, then compare</summary>
            <div className="mt-3 grid gap-2 border-t pt-3">
              <p className="font-serif text-xl">{note.revision}</p>
              <p lang="pt-PT" className="text-sm">{note.reason}</p>
              {listen && <Button className="justify-self-start" variant="secondary" size="sm" onClick={() => listen(note.revision)}><Volume2 aria-hidden />Listen</Button>}
            </div>
          </details>
        </article>
      ))}
      {!review.notes.length && <p className="text-sm">No specific edits to show for these replies.</p>}
      <article className="grid min-w-0 gap-2 rounded-2xl bg-brand-subtle p-5">
        <h2 className="text-xs font-semibold tracking-widest text-brand uppercase">Try in your next reply</h2>
        <p className="font-serif text-2xl">{review.phrase}</p>
        <p lang="pt-PT" className="text-sm">{review.meaning}</p>
        <p className="italic">{review.example}</p>
        <Button className="mt-2 justify-self-start" variant="brand" onClick={() => resume(true)}>Practise in chat <ArrowRight aria-hidden /></Button>
      </article>
      <RememberGoal suggestedGrammar={coaching?.focus} review={review} />
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="secondary" onClick={() => resume(false)}>Back to chat</Button>
        <Button variant="ghost" onClick={finish}>End &amp; clear</Button>
      </div>
    </section>
  );
}
