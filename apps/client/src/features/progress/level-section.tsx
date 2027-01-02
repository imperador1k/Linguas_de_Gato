import { GRAMMAR_LEVELS, type LearningSnapshot, type DateRange, type StudyLevel } from '@ldg/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { SELECT_CLASS } from '@/components/ui/choice-group';
import { levelPractice } from './level-practice';

export function LevelSection({
  snapshot,
  range,
  initial,
}: {
  snapshot: LearningSnapshot;
  range: DateRange;
  initial: StudyLevel;
}) {
  const [level, setLevel] = useState(initial);
  const counts = levelPractice(snapshot, range, level);
  const done = Object.values(counts).filter(Boolean).length;
  return (
    <section className="grid gap-3 rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-2xl">Practice by level</h2>
        <select
          aria-label="Exercise level"
          className={SELECT_CLASS + ' max-w-24'}
          value={level}
          onChange={(event) => setLevel(event.target.value as StudyLevel)}
        >
          {GRAMMAR_LEVELS.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </div>
      <p role="status" className="text-sm">
        {done} of 5 skills practised at {level} in this period
      </p>
      <ul className="grid gap-2 sm:grid-cols-5">
        {Object.entries(counts).map(([skill, count]) => (
          <li key={skill}>
            <Link
              to={'/' + skill.toLowerCase()}
              className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm hover:bg-accent sm:flex-col"
            >
              <span className="underline">{skill}</span>
              <strong className={count ? 'text-brand' : 'text-muted-foreground'}>{count}</strong>
            </Link>
          </li>
        ))}
      </ul>
      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer">What counts?</summary>
        <p className="mt-2">
          Each checked listening or grammar set, completed text or submitted reading quiz for that text, saved speaking
          attempt and submitted writing task counts once per level. Repeating a set or revising the same text adds no extra
          count. Only tasks with a recorded level appear. Changing this filter leaves your profile unchanged.
        </p>
      </details>
    </section>
  );
}
