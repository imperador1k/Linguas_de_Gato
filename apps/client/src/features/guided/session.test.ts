import { describe, expect, it } from 'vitest';
import { studySchema, type Course } from '@ldg/shared';
import { choose, classify, countTurn, dictationWeek, type Turn } from './session';
import { practicePool, record } from './study';

const course: Course = { level: 'Pre-A1', goal: 'C1', reviews: {} };
const pool = practicePool('en', course, 'core');
const [short, long, medium] = [pool[0]!, pool[1]!, pool[2]!];

describe('continuous dictation', () => {
  it('starts short, adjusts by length and keeps due reviews first', () => {
    expect(choose(pool, course, [], 10)).toEqual(short);
    expect(choose(pool, course, [{ task: short, result: 'first' }], 10)).toEqual(long);
    expect(choose(pool, course, [{ task: short, result: 'assisted' }], 10)).toEqual(medium);
    expect(choose(pool, record(course, long.id, false, 0), [], 90000000)).toEqual(long);
  });
  it('retries once after two intervening phrases, even if the last answer needed support', () => {
    const turns: Turn[] = [
      { task: short, result: 'assisted' },
      { task: medium, result: 'first' },
      { task: long, result: 'assisted' },
    ];
    expect(choose(pool, course, turns, 10)).toEqual(short);
    turns.push({ task: short, result: classify(turns, short, true) });
    expect(turns.at(-1)?.result).toBe('recovered');
    expect(choose(pool, course, turns, 10)).toEqual(long);
    turns.push({ task: long, result: classify(turns, long, false) });
    expect(choose(pool, course, turns, 10)).toBeUndefined();
  });
  it('retains only aggregate counts, excludes retries from attempts and uses local calendar dates', () => {
    const now = new Date(2027, 2, 30, 10).getTime();
    let updated = countTurn(course, 'first', new Date(2027, 2, 23, 23).getTime());
    updated = countTurn(updated, 'first', new Date(2027, 2, 24, 0).getTime());
    updated = countTurn(updated, 'assisted', now);
    updated = countTurn(updated, 'recovered', now);
    expect(dictationWeek(updated, now)).toEqual({ days: 2, attempted: 2, first: 1, recovered: 1 });
    expect(studySchema.safeParse({ target: 'en', courses: { en: updated } }).success).toBe(true);
  });
});
