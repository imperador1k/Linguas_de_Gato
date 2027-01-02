import { describe, it, expect } from 'vitest';
import { STUDY_LEVELS } from '@ldg/shared';
import {
  changeDuration,
  dailyTargets,
  buildSteps,
  dayKey,
  finish,
  remaining,
  MAX_MINUTES,
  prepare,
  toggleTimer,
  matchesBlock,
  planSchema,
  type Context,
  type Plan,
} from './planner';

const context: Context = { level: 'C1', review: 0, train: 0, goals: 0, recall: false, work: [], weekday: 0 };
describe('daily plan', () => {
  it('allocates exactly the available minutes for every level and budget', () => {
    for (const level of [undefined, ...STUDY_LEVELS]) {
      for (let budget = 1; budget <= MAX_MINUTES; budget++) {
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
    expect(
      buildSteps(30, { ...context, recall: true, review: 6, train: 2, goals: 1 }).map((s) => s.kind),
    ).toEqual(['recall', 'review', 'train', 'goal', 'listen']);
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
    expect(
      planSchema.safeParse({ ...plan, steps: [{ ...plan.steps[0], path: '//example.com' }] }).success,
    ).toBe(false);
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
    for (let n = 1; n <= MAX_MINUTES; n++) {
      const steps = buildSteps(n, { ...context, week, targets, goals: 1, review: 3 });
      expect(steps.reduce((a, s) => a + s.minutes, 0)).toBe(n);
      expect(steps.filter((s) => s.evidence).length).toBeLessThanOrEqual(1);
      expect(planSchema.safeParse({ date: '2027-1-1', language: 'en', steps }).success).toBe(true);
    }
  });
});

describe('mixed level profiles', () => {
  it('offers practice at foundation level instead of sending a beginner to advanced generators', () => {
    const levels = { Listening: 'A1', Reading: 'A2', Writing: 'A2' } as const;
    const steps = buildSteps(60, { ...context, levels });
    expect(steps[0]).toMatchObject({
      kind: 'repeat',
      prioritySkill: 'Listening',
      path: '/practice?skill=Listening&mode=dictation',
    });
    expect(steps.some((s) => ['listen', 'read', 'write'].includes(s.kind))).toBe(false);
    expect(steps.reduce((n, s) => n + s.minutes, 0)).toBe(60);
    expect(planSchema.shape.steps.safeParse(steps).success).toBe(true);
  });
});

describe('study time', () => {
  const plan: Plan = { date: '2027-1-1', language: 'en', steps: buildSteps(120, context) };
  it('preserves the full budget while preparing and resets only the current clock', () => {
    const prepared = prepare(finish(plan, 'done'));
    const full = prepared.steps[1]!.minutes * 60000;
    expect(remaining(prepared, 99999999)).toBe(full);
    expect(matchesBlock(prepared, '/writing')).toBe(false);
    expect(matchesBlock(prepared, '/speaking/conversation')).toBe(true);
    const started = toggleTimer(prepared, 2000);
    const paused = toggleTimer(started, 62000);
    expect(remaining(paused, 500000)).toBe(full - 60000);
    expect(prepare(paused)).toEqual(prepared);
    expect(prepare(started)).toEqual(prepared);
    const expired = toggleTimer(paused, 500000);
    expect(remaining(expired, 500000 + full)).toBe(0);
    expect(prepare(expired)).toEqual(prepared);
  });
  it('edits the current duration without starting a ready clock or changing later blocks', () => {
    const ready = changeDuration(prepare(plan), 90, 1000);
    expect(ready.timer).toEqual({ running: false, ready: true, left: 5400000 });
    expect(ready.steps.slice(1)).toEqual(plan.steps.slice(1));
    expect(planSchema.parse(ready)).toEqual(ready);
  });
  it('preserves elapsed study time when running, paused or extended after expiry', () => {
    const started = toggleTimer(prepare(plan), 1000);
    expect(changeDuration(started, 12, 121000).timer).toEqual({ running: true, end: 721000 });
    const paused = toggleTimer(started, 121000);
    expect(changeDuration(paused, 12, 900000).timer).toEqual({ running: false, left: 600000 });
    for (const n of [0, 1, 2, 2.5, NaN, MAX_MINUTES + 1])
      expect(changeDuration(paused, n, 900000)).toBe(paused);
    const expiredAt = 1000 + plan.steps[0]!.minutes * 60000;
    const extended = changeDuration(started, plan.steps[0]!.minutes + 3, expiredAt + 5000);
    expect(remaining(extended, expiredAt + 5000)).toBe(180000);
  });
  it('uses a varied two-hour plan and rejects longer than the configured maximum', () => {
    expect(plan.steps.map((s) => s.kind)).toEqual(
      expect.arrayContaining(['grammar', 'write', 'read', 'listen', 'chat', 'repeat']),
    );
    const novice = buildSteps(120, { ...context, level: 'Pre-A1' });
    expect(novice.some((s) => s.path === '/practice?mode=dictation&topic=travel')).toBe(true);
    expect(() => buildSteps(MAX_MINUTES + 1, context)).toThrow();
  });
});
