import { formatSpokenDuration, transcriptFromSegments, type SpeakingAttempt } from '@ldg/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import { findLibraryPrompt } from './prompt-library';
import type { SpeakingStorage } from './storage/speaking-storage';

export function NextSpeakingStep({ attempt, storage }: { attempt: SpeakingAttempt; storage: SpeakingStorage }) {
  const [previous, setPrevious] = useState<SpeakingAttempt | null | 'loading' | 'missing' | 'error'>(null);
  const task = findLibraryPrompt(attempt.prompt.promptId ?? '');
  if (!task) return null;
  const next = task.nextPromptId && findLibraryPrompt(task.nextPromptId);

  async function compare() {
    setPrevious('loading');
    try {
      const history = await storage.repository.listAttempts();
      setPrevious(history.find(item => item.createdAt < attempt.createdAt && item.prompt.source === 'library' &&
        item.prompt.promptId === attempt.prompt.promptId && item.language === attempt.language) ?? 'missing');
    } catch {
      setPrevious('error');
    }
  }

  return (
    <section aria-label="Speaking practice" className="mb-6 grid gap-3 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        {next && <Link className={buttonVariants({ size: 'sm' })} to={`/speaking/practice/library/${next.id}`}>Next turn · {next.title.split(' · ').pop()}</Link>}
        <Link className={buttonVariants({ variant: 'secondary', size: 'sm' })} to={`/speaking/practice/library/${task.id}`}>Speak again</Link>
        <button type="button" className="px-2 py-2 text-sm font-medium text-brand underline" disabled={previous === 'loading'}
          onClick={() => previous && previous !== 'error' ? setPrevious(null) : void compare()}>
          {previous === 'loading' ? 'Loading…' : previous && previous !== 'error' ? 'Close comparison' : 'Compare with previous answer'}
        </button>
      </div>
      {previous === 'missing' && <p role="status" className="text-sm">First answer to this prompt. Choose one change and record it again to compare.</p>}
      {previous === 'error' && <p role="alert">Could not load the earlier answer. Try again.</p>}
      {previous && typeof previous === 'object' && (
        <>
          <p className="text-sm text-muted-foreground">Compare your reviewed transcripts. Which answer makes the point more clearly? What would you keep?</p>
          <div className="grid gap-4 md:grid-cols-2">
            {[previous, attempt].map(item => (
              <div key={item.id} className="min-w-0 space-y-2 text-sm">
                <h3 className="font-semibold">{item === previous ? 'Previous' : 'This answer'} · {item.mode} · {formatSpokenDuration(item.recordingDurationMs / 1000)} · {item.fluency.wordCount} words</h3>
                <p className="max-h-64 overflow-auto break-words leading-relaxed">{transcriptFromSegments(item.transcript.segments)}</p>
                {item === previous && <Link className="text-brand underline" to={`/speaking/attempts/${item.id}`}>Open previous attempt</Link>}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
