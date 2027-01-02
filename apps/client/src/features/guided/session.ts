import type { Course } from '@ldg/shared';
import type { Lesson } from './topics';

export type Result = 'first' | 'assisted' | 'recovered' | 'repeated';
export type Turn = { task: Lesson; result: Result };

export function classify(turns: Turn[], task: Lesson, clean: boolean): Result {
  if (turns.some((t) => t.task.id === task.id)) return clean ? 'recovered' : 'repeated';
  return clean ? 'first' : 'assisted';
}

// Each difficult phrase gets one later attempt. A retry never inflates the first-pass score.
export function choose(pool: Lesson[], course: Course, turns: Turn[], now: number) {
  const fresh = pool.filter((item) => !turns.some((t) => t.task.id === item.id));
  const retries = turns.filter(
    ({ task, result }) =>
      result === 'assisted' &&
      !turns.some((t) => t.task.id === task.id && (t.result === 'recovered' || t.result === 'repeated')),
  );
  const retry = retries.find((t) => turns.length - turns.indexOf(t) >= 3);
  if (retry || !fresh.length) return (retry ?? retries[0])?.task;
  const due = (t: Lesson) => course.reviews[t.id]?.due ?? Infinity;
  const priority = (t: Lesson) => (due(t) <= now ? 0 : course.reviews[t.id] ? 2 : 1);
  const last = turns.at(-1);
  const words = (t: Lesson) => t.phrase.split(/\s+/).length;
  const direction = last?.result === 'first' || last?.result === 'recovered' ? -1 : 1;
  return fresh.sort(
    (a, b) =>
      priority(a) - priority(b) || (priority(a) === 0 ? due(a) - due(b) : 0) || direction * (words(a) - words(b)),
  )[0];
}

function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function countTurn(course: Course, result: Result, now: number): Course {
  const day = dateKey(new Date(now));
  const rows = course.dictationDays ?? [];
  const row = rows.find((d) => d.day === day) ?? { day, attempted: 0, first: 0, recovered: 0 };
  const isNew = result === 'first' || result === 'assisted';
  const next = {
    day,
    attempted: row.attempted + Number(isNew),
    first: row.first + Number(result === 'first'),
    recovered: row.recovered + Number(result === 'recovered'),
  };
  return { ...course, dictationDays: [next, ...rows.filter((d) => d.day !== day)].slice(0, 28) };
}

export function dictationWeek(course: Course, now: number) {
  const start = new Date(now);
  start.setDate(start.getDate() - 6);
  const rows = (course.dictationDays ?? []).filter(
    (row) => row.day >= dateKey(start) && row.day <= dateKey(new Date(now)),
  );
  return rows.reduce(
    (total, row) => ({
      attempted: total.attempted + row.attempted,
      first: total.first + row.first,
      recovered: total.recovered + row.recovered,
      days: total.days + 1,
    }),
    { attempted: 0, first: 0, recovered: 0, days: 0 },
  );
}
