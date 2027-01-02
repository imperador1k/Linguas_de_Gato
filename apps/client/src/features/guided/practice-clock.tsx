import { useEffect, useState } from 'react';
import { type LanguageCode } from '@ldg/shared';
import { Button } from '@/components/ui/button';
import { Timer, saveDailyPlan, useDaily } from '../daily/daily-plan';
import { Minutes } from '../daily/duration';
import { MAX_MINUTES, dayKey, matchesBlock, prepare, toggleTimer, type Plan } from '../daily/planner';

export function startClock(minutes: number, language: LanguageCode, now: number): Plan {
  return {
    date: dayKey(new Date(now)),
    language,
    steps: [{ kind: 'learn', path: '/practice', minutes }],
    timer: { running: true, end: now + minutes * 60000 },
  };
}

export function usePracticeClock() {
  const { plan, language } = useDaily();
  const [local, setLocal] = useState<Plan>();
  const daily = !!plan?.timer && matchesBlock(plan, '/practice');
  const [draft, setDraft] = useState('10');
  const minutes = Number(draft);
  const valid = Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_MINUTES;
  useEffect(() => {
    if (daily) setLocal(undefined);
    function pause() {
      if (document.hidden)
        setLocal((current) => (current?.timer?.running ? toggleTimer(current, Date.now()) : current));
    }
    document.addEventListener('visibilitychange', pause);
    return () => document.removeEventListener('visibilitychange', pause);
  }, [daily]);
  return {
    language,
    daily,
    plan: daily ? plan : local,
    draft,
    setDraft,
    valid,
    setLocal,
    start(now: number) {
      if (valid && !daily && !local) setLocal(startClock(minutes, language, now));
    },
    restartClock(now: number, chosenMinutes: number) {
      if (daily) {
        if (plan?.timer) saveDailyPlan(toggleTimer(prepare(plan), now));
      } else {
        setLocal(startClock(chosenMinutes, language, now));
      }
    },
  };
}
export type PracticeClock = ReturnType<typeof usePracticeClock>;

export function FreeClock({ clock }: { clock: PracticeClock }) {
  if (clock.daily) return null;
  if (clock.plan)
    return (
      <div className="flex flex-wrap items-center gap-1 rounded-xl border bg-card p-2">
        <Timer plan={clock.plan} commit={clock.setLocal} />
        <Button size="sm" variant="ghost" onClick={() => clock.setLocal(undefined)}>
          Sem relógio
        </Button>
      </div>
    );
  return <ClockSetup clock={clock} />;
}

function ClockSetup({ clock }: { clock: PracticeClock }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <details
      name="guided-time"
      onToggle={(e) => setExpanded(e.currentTarget.open)}
      className="rounded-xl border bg-card p-4 text-sm"
    >
      <summary className="cursor-pointer font-medium">Tempo de prática · Opcional</summary>
      {expanded && (
        <div className="mt-3 grid gap-3">
          <Minutes value={clock.draft} setValue={clock.setDraft} />
          {!clock.valid && <p role="alert">Escolhe entre 1 e {MAX_MINUTES} minutos inteiros.</p>}
          <Button disabled={!clock.valid} onClick={() => clock.start(Date.now())}>
            Iniciar tempo
          </Button>
        </div>
      )}
    </details>
  );
}
