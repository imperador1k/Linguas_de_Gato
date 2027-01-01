import { describe, expect, it } from 'vitest';
import { PREFERENCE_KEYS, STUDY_KEY, studySchema, type Course } from '@ldg/shared';
import { matches, queue, record } from './study';
import { english } from './english';

const starter: Course = { level: 'Pre-A1', goal: 'C1', reviews: {} };
const day = 86400000;

describe('guided practice', () => {
  it('keeps stable unique IDs and accepts typographical variations only', () => {
    const tasks = Object.values(english).flat();
    expect(new Set(tasks.map((t) => t.id)).size).toBe(tasks.length);
    expect(matches(' I’m  ready! ', "I'm ready.")).toBe(true);
    expect(matches('I am ready', "I'm ready.")).toBe(false);
  });

  it('prioritises due reviews over new phrases without rewarding early repetition', () => {
    const first = record(starter, 'hello', true, 0);
    expect(queue('en', first, 1).next.id).toBe('name');
    expect(record(first, 'hello', true, 1)).toBe(first);
    expect(queue('en', first, day).next.id).toBe('hello');
    const correct = record(first, 'hello', true, day);
    expect(queue('en', correct, day).recalled).toBe(1);
    expect(correct.reviews.hello?.due).toBe(4 * day);
    expect(record(correct, 'hello', false, 4 * day).reviews.hello).toEqual({ streak: 0, due: 5 * day });
    expect(queue('en', { ...correct, level: 'C1' }, 5 * day).ready).toBe(0);
  });

  it('includes study settings in backups and rejects invalid goals', () => {
    expect(PREFERENCE_KEYS).toContain(STUDY_KEY);
    const plan = { target: 'en', courses: { en: record(starter, 'hello', false, 0) } };
    expect(studySchema.parse(plan)).toEqual(plan);
    plan.courses.en.level = 'C2';
    expect(studySchema.safeParse(plan).success).toBe(false);
  });
});
