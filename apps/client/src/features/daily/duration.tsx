import { useState } from 'react';
import { Clock3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MAX_MINUTES, changeDuration, remaining, type Plan } from './planner';

export function Minutes({ value, setValue }: { value: string; setValue: (value: string) => void }) {
  const minutes = Number(value);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {[5, 10, 15, 20, 30].map((n) => (
        <Button
          size="sm"
          key={n}
          aria-pressed={minutes === n}
          variant={minutes === n ? 'primary' : 'secondary'}
          onClick={() => setValue(String(n))}
        >
          {n} min
        </Button>
      ))}
      <label className="flex items-center gap-2 text-sm">
        Outro
        <input
          aria-label="Duração em minutos"
          type="number"
          min={1}
          max={MAX_MINUTES}
          required
          className="h-9 w-20 rounded-lg border bg-card px-2"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />{' '}
        min
      </label>
    </div>
  );
}

export function DurationEditor({ plan, commit }: { plan: Plan; commit: (plan: Plan) => void }) {
  const [draft, setDraft] = useState<string>();
  const step = plan.steps.find((s) => !s.result);
  if (!step || !plan.timer) return null;
  if (draft === undefined)
    return (
      <Button size="sm" variant="ghost" onClick={() => setDraft(String(step.minutes))}>
        <Clock3 aria-hidden /> Ajustar tempo
      </Button>
    );
  const spent = Math.max(0, step.minutes * 60000 - remaining(plan, Date.now()));
  const minutes = Number(draft);
  const valid = Number.isInteger(minutes) && minutes > 0 && minutes <= MAX_MINUTES;
  const tooShort = minutes * 60000 <= spent;
  return (
    <form
      className="grid w-full gap-3 rounded-lg border bg-card p-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const next = changeDuration(plan, minutes, Date.now());
        if (next !== plan) {
          commit(next);
          setDraft(undefined);
        }
      }}
    >
      <p>Tempo total do bloco · Manténs o tempo já estudado.</p>
      <Minutes value={draft} setValue={setDraft} />
      {!valid ? (
        <p role="alert">Escolhe entre 1 e {MAX_MINUTES} minutos inteiros.</p>
      ) : tooShort ? (
        <p role="alert">Escolhe mais tempo do que já estudaste ou reinicia o relógio.</p>
      ) : (
        <p className="text-muted-foreground">
          Tempo restante · {Math.ceil((minutes * 60000 - spent) / 60000)} min aprox.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" type="submit" disabled={!valid || tooShort}>
          Aplicar tempo
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setDraft(undefined)}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
