import { describe, it, expect } from 'vitest';
import { STUDY_LEVELS } from '@ldg/shared';
import {
  dailyTargets,
  buildSteps,
  dayKey,
  finish,
  remaining,
  planSchema,
  type Context,
  type Plan,
} from './planner';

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

describe('adaptive blocks', () => {
  const active = [
    { category: 'prepositions', preliminary: false, action: { type: 'train', category: 'prepositions' } },
    {
      category: 'reading_inference',
      preliminary: false,
      action: { type: 'open', path: '/reading/texts/example', label: 'Read' },
    },
  ] as const;
  const insights = [
    { category: 'prepositions', status: 'recurring', errors: 6, sources: 3 },
    { category: 'reading_inference', status: 'recurring', errors: 4, sources: 2 },
  ] as const;
  const targets = dailyTargets(active, insights, ['reading_inference']);
  it('only considers active recurring patterns and prefers a matching personal focus', () => {
    expect(dailyTargets([], insights, [])).toEqual([]);
    expect(dailyTargets(active, [{ ...insights[0], status: 'improving' }], [])).toEqual([]);
    expect(dailyTargets([{ ...active[0], preliminary: true }], insights, [])).toEqual([]);
    expect(
      dailyTargets([{ ...active[1], action: { ...active[1].action, path: '//other.site' } }], insights, []),
    ).toEqual([]);
    expect(targets[0]?.path).toBe('/reading/texts/example');
    expect(targets[1]?.path).toBe('/grammar?practise=prepositions');
  });
  it('preserves reviews, avoids repeating a skipped topic and leaves beginners on supported tasks', () => {
    const first = buildSteps(15, { ...context, targets, recall: true });
    expect(first.map((s) => s.kind)).toEqual(['recall', 'targeted', 'chat']);
    const covered = first.map((s) => ({ ...s, result: 'skip' as const }));
    expect(buildSteps(5, { ...context, targets, covered })[0]?.evidence?.category).toBe('prepositions');
    expect(buildSteps(15, { ...context, targets, level: 'A2' }).some((s) => s.evidence)).toBe(false);
    expect(buildSteps(3, { ...context, targets })[0]?.kind).toBe('learn');
  });
  it('fills remaining time from less practised skills and keeps the selected budget', () => {
    const week = { listening: 4, reading: 3, writing: 0 };
    expect(buildSteps(30, { ...context, week }).at(-1)).toMatchObject({ kind: 'write', weeklyCount: 0 });
    for (let n = 1; n <= 60; n++) {
      const steps = buildSteps(n, { ...context, week, targets, goals: 1, review: 3 });
      expect(steps.reduce((a, s) => a + s.minutes, 0)).toBe(n);
      expect(steps.filter((s) => s.evidence).length).toBeLessThanOrEqual(1);
      expect(planSchema.safeParse({ date: '2027-1-1', language: 'en', steps }).success).toBe(true);
    }
  });
});

describe('mixed level profiles', () => {
  it('offers practice at foundation level instead of sending a beginner to advanced generators', () => {
    const levels = {Listening:'A1', Reading:'A2', Writing:'A2'} as const;
    const steps=buildSteps(60,{...context,levels});
    expect(steps[0]).toMatchObject({kind:'repeat',prioritySkill:'Listening',path:'/practice?skill=Listening&mode=dictation'});
    expect(steps.some(s=>['listen','read','write'].includes(s.kind))).toBe(false);
    expect(steps.reduce((n,s)=>n+s.minutes,0)).toBe(60);
    expect(planSchema.shape.steps.safeParse(steps).success).toBe(true);
  });
});
