import { followUpSchema, transcriptFromSegments, type FollowUp, type FollowUpRequest, type SpeakingAttempt } from '@ldg/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { useApiJob } from '@/lib/use-api-job';
import { describeSpeakingStorageError, type SpeakingStorage } from './storage/speaking-storage';

export function Conversation({ attempt, storage, available, onChange }: {
  attempt: SpeakingAttempt;
  storage: SpeakingStorage;
  available: boolean;
  onChange: (updated: SpeakingAttempt) => void;
}) {
  const [focus, setFocus] = useState<FollowUpRequest['focus']>('clarify');
  const [saving, setSaving] = useState(false);
  const job = useApiJob<FollowUpRequest, FollowUp>('/api/speaking/follow-ups', followUpSchema, 'Could not create a question.');
  const running = job.state.phase === 'running';
  const { followUp, conversation, prompt } = attempt;

  async function ask() {
    const answer = await job.start({
      task: prompt.instructions, level: prompt.level, focus,
      transcript: transcriptFromSegments(attempt.transcript.segments),
    });
    if (!answer) return;
    setSaving(true);
    try {
      const updated = await storage.repository.updateAttempt(attempt.id, current => ({
        ...current, followUp: answer, updatedAt: Date.now(),
      }));
      if (updated) onChange(updated);
      else job.fail('This answer has been deleted.');
    } catch (error) {
      job.fail(describeSpeakingStorageError(error));
    } finally {
      setSaving(false);
    }
  }

  if (!available && !followUp && !conversation) return null;
  return (
    <section aria-label="Conversation" className="mb-6 grid gap-3 rounded-xl border bg-card p-4">
      {conversation && (
        <div className="grid gap-1 border-b pb-3">
          <Link className="text-sm text-brand underline" to={`/speaking/attempts/${encodeURIComponent(conversation.parentId)}`}>
            Previous answer · Turn {conversation.turn - 1}
          </Link>
          <p className="break-words">Turn {conversation.turn} · {prompt.instructions}</p>
        </div>
      )}
      {followUp && (
        <div className="grid gap-2 break-words" role="status">
          <blockquote className="border-l-2 pl-3 text-sm text-muted-foreground">You said “{followUp.quote}”</blockquote>
          <h2 className="font-semibold">{followUp.question}</h2>
          <Link className={buttonVariants({ className: 'justify-self-start' })} to={`/speaking/practice/follow-up/${encodeURIComponent(attempt.id)}`}>
            Answer aloud · Turn {(conversation?.turn ?? 1) + 1}
          </Link>
        </div>
      )}
      {available && (
        <details open={!followUp}>
          <summary className="cursor-pointer text-sm font-medium">{followUp ? 'Replace this question' : 'Continue the conversation'}</summary>
          <p className="my-2 text-sm text-muted-foreground">This sends the current task, level and reviewed transcript to Groq with your choice. Audio stays here.</p>
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Follow-up style" className="rounded-md border bg-background p-2 text-sm" disabled={running || saving}
              value={focus} onChange={event => setFocus(event.target.value as FollowUpRequest['focus'])}>
              <option value="clarify">Ask me to clarify</option>
              <option value="example">Ask for an example</option>
              <option value="challenge">Challenge my view</option>
            </select>
            {running ? <Button variant="secondary" onClick={job.cancel}>Cancel</Button> :
              <Button variant="brand" disabled={saving} onClick={() => void ask()}>{followUp ? 'Replace question' : 'Ask a follow-up'}</Button>}
          </div>
          {running && <p role="status" className="mt-2 text-sm">Preparing your question…</p>}
          {job.state.phase === 'failed' && <p role="alert" className="mt-2 text-sm">{job.state.message}</p>}
        </details>
      )}
    </section>
  );
}
