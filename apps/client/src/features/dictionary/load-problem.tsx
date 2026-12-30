import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { reloadDecision, useVolatileMedia } from '@/lib/volatile-media';
import { useHasWorkInProgress } from '@/lib/work-in-progress';
import { describeLoadProblem } from './dictionary-view';

/**
 * Reloads only when pressed, never by itself: if the new app is not served yet, the message comes back instead of a
 * loop. It keeps the update banner's rules: it waits for work in progress, and says which audio a reload would lose.
 */
function ReloadPage() {
  const busy = useHasWorkInProgress();
  const volatile = useVolatileMedia();
  const decision = reloadDecision({ busy, volatile });
  return (
    <>
      {decision === 'wait' ? <p className="mt-2">Finish or cancel what is in progress first; it would be lost on reload.</p> : null}
      {decision === 'confirm' ? (
        <>
          <p className="mt-2">Some audio isn’t saved in this browser and would be lost:</p>
          <ul>
            {volatile.map((item) => (
              <li key={item.key}>
                <Link to={item.path} className="break-all underline underline-offset-4">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <Button variant="secondary" size="sm" className="mt-3" disabled={decision === 'wait'} onClick={() => window.location.reload()}>
        {decision === 'confirm' ? 'Reload anyway' : 'Reload the page'}
      </Button>
    </>
  );
}

/** A loader failure in plain words, with the one action that can help: a retry, a reload, or none. */
export function LoadProblem({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const problem = describeLoadProblem(error);
  return (
    <Notice tone="error" role="alert">
      <p className="font-medium">{problem.title}</p>
      <p>{problem.detail}</p>
      {problem.retryable ? (
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
      {problem.reload ? <ReloadPage /> : null}
    </Notice>
  );
}
