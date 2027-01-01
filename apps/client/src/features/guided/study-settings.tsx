import { Link } from 'react-router';
import { CEFR_LEVELS, LANGUAGES, STUDY_LEVELS, type CefrLevel, type StudyLevel } from '@ldg/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { SELECT_CLASS } from '@/components/ui/choice-group';
import { updateCourse, useStudy } from './study';

const labels: Record<StudyLevel, string> = {
  'Pre-A1': 'Começo do zero',
  A1: 'Uso frases simples',
  A2: 'Falo de rotinas',
  B1: 'Conto experiências',
  B2: 'Defendo opiniões',
  C1: 'Falo com fluidez',
  C2: 'Exprimo nuances',
};

export function StudySettings({ start = false }: { start?: boolean }) {
  const { course, language } = useStudy();
  const [level, setLevel] = useState<StudyLevel>(course?.level ?? 'Pre-A1');
  const [goal, setGoal] = useState<CefrLevel>(course?.goal ?? 'C1');
  const [enabled, setEnabled] = useState(course?.assessment?.enabled ?? false);
  const [status, setStatus] = useState('');
  return (
    <form
      className="grid gap-4 rounded-2xl border bg-card p-5"
      onChange={() => setStatus('')}
      onSubmit={(e) => {
        e.preventDefault();
        const saved = updateCourse(language, (old) => ({
          ...old,
          level,
          goal,
          reviews: old?.reviews ?? {},
          assessment: old?.assessment ? { ...old.assessment, enabled } : undefined,
        }));
        setStatus(saved ? 'Plano guardado.' : 'Não foi possível guardar. Verifica o armazenamento do navegador.');
      }}
    >
      <h2 className="font-serif text-2xl">{LANGUAGES[language].name} · Plano de estudo</h2>
      <Link to="/placement" className="text-sm font-semibold text-brand underline">
        Discover my level
      </Link>
      {course?.assessment && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          Usar os níveis por competência no plano e nos exercícios
        </label>
      )}
      <p className="text-sm">Escolhe o que já consegues fazer. Podes mudar de nível sem perder as revisões.</p>
      <label className="grid gap-2 text-sm">
        Nível atual
        <select
          className={SELECT_CLASS}
          value={level}
          onChange={(e) => {
            const value = e.target.value as StudyLevel;
            setLevel(value);
            if (value !== 'Pre-A1' && STUDY_LEVELS.indexOf(value) > STUDY_LEVELS.indexOf(goal)) setGoal(value);
          }}
        >
          {STUDY_LEVELS.map((l) => (
            <option key={l} value={l}>
              {l} · {labels[l]}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-2 text-sm">
        Objetivo
        <select className={SELECT_CLASS} value={goal} onChange={(e) => setGoal(e.target.value as CefrLevel)}>
          {CEFR_LEVELS.filter((l) => STUDY_LEVELS.indexOf(l) >= STUDY_LEVELS.indexOf(level)).map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </label>
      <p className="text-xs leading-relaxed text-muted-foreground">
        A prática guiada começa em Pré-A1, a conversa em A1 e os geradores de exercícios em B1.
      </p>
      <Button variant="brand" type="submit">
        {start ? 'Começar' : 'Guardar plano'}
      </Button>
      <span role="status">{status}</span>
    </form>
  );
}
