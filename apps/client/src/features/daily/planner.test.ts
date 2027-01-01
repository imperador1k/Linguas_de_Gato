import { describe, it, expect } from 'vitest';
import { STUDY_LEVELS } from '@ldg/shared';
import { buildSteps, dayKey, finish, remaining, planSchema, type Context, type Plan } from './planner';

const context: Context = { level: 'C1', review: 0, train: 0, goals: 0, recall: false, work: [], weekday: 0 };
describe('daily plan', () => {
  it('allocates exactly the available minutes for every level and budget', () => {
    for (const level of [undefined, ...STUDY_LEVELS]) {
      for (let budget = 1; budget <= 60; budget++) {
        const steps = buildSteps(budget, { ...context, level });
        expect(steps.reduce((n, s) => n + s.minutes, 0)).toBe(budget);
        expect(steps.every((s) => s.minutes >= Math.min(2, budget))).toBe(true);
        if (!level || level === 'Pre-A1')
          expect(steps.every((s) => ['learn', 'repeat', 'chat'].includes(s.kind))).toBe(true);
      }
    }
    expect(() => buildSteps(0, context)).toThrow();
    expect(() => buildSteps(1.5, context)).toThrow();
  });
  it('balances retrieval, practice and open conversation', () => {
    expect(buildSteps(15, { ...context, level: 'Pre-A1' }).map((s) => s.minutes)).toEqual([5, 10]);
    expect(buildSteps(15, context).map((s) => s.minutes)).toEqual([5, 10]);
    expect(buildSteps(30, { ...context, recall: true, review: 6, train: 2, goals: 1 }).map((s) => s.kind)).toEqual(
      ['recall', 'review', 'train', 'goal', 'listen'],
    );
    expect(
      buildSteps(15, {
        ...context,
        work: [
          {
            id: 'one',
            module: 'reading',
            title: 'Book',
            detail: '',
            status: 'in_progress',
            path: '/reading/texts/one',
            at: 10,
          },
        ],
      })[0]?.kind,
    ).toBe('resume');
  });
  it('keeps elapsed time separate from self-reported completion and limits destinations', () => {
    const plan: Plan = {
      date: '2027-1-1',
      language: 'en',
      steps: buildSteps(15, context),
      timer: { running: true, end: 1200 },
    };
    expect(remaining(plan, 1500)).toBe(0);
    expect(remaining({ ...plan, timer: { running: false, left: 100 } }, 1500)).toBe(100);
    expect(plan.steps[0]?.result).toBeUndefined();
    const next = finish(plan, 'skip');
    expect(next.timer).toBeUndefined();
    expect(finish(next, 'done').steps.map((s) => s.result)).toEqual(['skip', 'done']);
    expect(planSchema.safeParse({ ...plan, steps: [{ ...plan.steps[0], path: '//example.com' }] }).success).toBe(
      false,
    );
    expect(dayKey(new Date(2027, 0, 1, 23, 59))).not.toEqual(dayKey(new Date(2027, 0, 2)));
  });
});
