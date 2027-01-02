import { describe, expect, it } from 'vitest';
import { studySchema, type Course } from '@ldg/shared';
import { matches, recordTurn, scenesFor, type Week } from './first-week';
import { nextWeekDay, weekPath } from './path';
import { buildSteps } from '../daily/planner';

const course: Course = { level: 'Pre-A1', goal: 'C1', reviews: {} };
const days = scenesFor('en')!;
describe('First week', () => {
  it('offers seven dialogues, alternative answers and a new identity for transfer', () => {
    expect(days).toHaveLength(7);
    for (const scene of days)
      for (const turn of scene.turns) {
        expect(turn.translation).toBeTruthy();
        expect(matches(turn, turn.answers[0]!)).toBe(true);
        expect(matches(turn, '')).toBe(false);
      }
    expect(matches(days[6]!.turns[1], 'I’m Rita!')).toBe(true);
    expect(matches(days[6]!.turns[1], 'My name is Ana')).toBe(false);
  });
  it('resumes through the study backup without counting hints or retries as independent recall', () => {
    let week: Week = { results: [] };
    for (let i = 0; i < 21; i++) {
      expect(nextWeekDay({ ...course, firstWeek: week })).toBe(1 + Math.floor(i / 3));
      if (i === 12) week.assisted = true;
      const restored = studySchema.parse({ target: 'en', courses: { en: { ...course, firstWeek: week } } });
      week = recordTurn(restored.courses.en!.firstWeek, i, i === 15);
      expect(week.results[i]).toBe(i < 12 ? 'guided' : i === 12 || i === 15 ? 'help' : 'solo');
    }
    expect(nextWeekDay({ ...course, firstWeek: week })).toBeUndefined();
    expect(() => recordTurn(week, 20, false)).toThrow();
    expect(() => recordTurn(week, 21, false)).toThrow();
  });
  it('respects short budgets, levels and blocks already covered', () => {
    const context = {
      ...course,
      firstWeek: true,
      recall: false,
      train: 0,
      review: 0,
      goals: 0,
      weekday: 0,
      work: [],
    };
    const steps = buildSteps(3, context);
    expect(steps).toEqual([{ path: weekPath, kind: 'learn', minutes: 3 }]);
    expect(buildSteps(5, { ...context, covered: steps })[0]?.path).not.toBe(weekPath);
    expect(buildSteps(5, { ...context, level: 'C1' })[0]?.path).not.toBe(weekPath);
  });
});
