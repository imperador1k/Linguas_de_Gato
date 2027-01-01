import {
  CATEGORY_INFO,
  conversationOpening,
  hasCoachingQuestion,
  type CallRequest,
  type CallReview,
  type MiloTarget,
} from '@ldg/shared';
import { Button } from '@/components/ui/button';
import { dailyTargets } from '../daily/planner';
import { useLearningEngine } from '../progress/use-learning-engine';
import { useLearningFocus } from '../progress/learning-focus';

export function CoachingSuggestion({
  level,
  start,
}: {
  level: CallRequest['level'];
  start: (target: MiloTarget) => void;
}) {
  const { derived } = useLearningEngine();
  const { focus } = useLearningFocus();
  if (!derived || level === 'A1' || level === 'A2') return null;
  const suggestion = dailyTargets(derived.recommendations.active, derived.insights, focus.categories).find(
    (item) => hasCoachingQuestion(item.evidence.category),
  );
  if (!suggestion) return null;
  const evidence = suggestion.evidence;
  const target: MiloTarget = { kind: 'grammar', focus: CATEGORY_INFO[evidence.category].label };
  return (
    <section className="grid min-w-0 gap-3 rounded-xl border border-brand/25 bg-brand-subtle p-4">
      <h2 className="font-semibold">Practise in conversation · {target.focus}</h2>
      <p className="text-sm" lang="pt-PT">
        {evidence.focus ? 'My Focus · ' : ''}
        {evidence.errors} erros em {evidence.sources} trabalhos. Experimenta usar esta estrutura numa conversa.
      </p>
      <p className="font-serif text-lg" lang="en">
        {conversationOpening('friends', level, target)}
      </p>
      <Button className="justify-self-start" variant="secondary" onClick={() => start(target)}>
        Start with this topic
      </Button>
      <p className="text-xs leading-relaxed text-muted-foreground" lang="pt-PT">
        Este botão inclui o tema na conversa e na revisão com a IA. Os erros anteriores e as contagens ficam neste
        dispositivo. Para conversar sem este tema, escolhe “Start conversation”.
      </p>
    </section>
  );
}

export function CoachingResult({ target, review }: { target: MiloTarget; review: CallReview }) {
  const check = review.assessment;
  return (
    <article className="grid gap-2 rounded-xl border bg-card p-4 text-sm">
      <h2 className="font-semibold">Your goal · {target.focus}</h2>
      {check && check.result !== 'unseen' ? (
        <>
          <blockquote>“{check.evidence}”</blockquote>
          <p className="font-medium">{check.result === 'used' ? 'Used in context' : 'Try again'}</p>
          <p lang="pt-PT">{check.feedback}</p>
        </>
      ) : (
        <p lang="pt-PT">
          Ainda não há uma tentativa que o Milo possa confirmar nestas respostas. Volta à conversa e experimenta
          outra frase.
        </p>
      )}
    </article>
  );
}
