import { topics, type Topic } from './topics';
import { describe, expect, it } from 'vitest';
import { PREFERENCE_KEYS, STUDY_KEY, studySchema, type Course } from '@ldg/shared';
import { matches, queue, record, restartStudy } from './study';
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

  it('offers three complete exercises per topic at every level', () => {
    for (const lessons of Object.values(english)) {
      expect(new Set(lessons.map((t) => t.phrase)).size).toBe(18);
      for (const topic of Object.keys(topics)) {
        expect(lessons.filter((t) => t.topic === topic)).toHaveLength(3);
      }
      for (const task of lessons) {
        expect(task.phrase.length).toBeLessThanOrEqual(100);
        expect(task.cue.trim()).toBeTruthy();
        expect(task.transfer.trim()).toBeTruthy();
      }
    }
    const reviews = Object.fromEntries(
      Object.values(english)
        .flat()
        .map((t) => [t.id, { due: day, streak: 1 }]),
    );
    expect(studySchema.safeParse({ target: 'en', courses: { en: { ...starter, reviews } } }).success).toBe(true);
  });

  it('preserves the original queue, isolates topics and cycles early practice', () => {
    let course = record(starter, 'hello', false, 0);
    for (const topic of Object.keys(topics) as Topic[]) {
      const selected = queue('en', course, day, topic);
      expect(selected.next.topic).toBe(topic);
      expect(selected.total).toBe(3);
    }
    for (const task of english['Pre-A1'].filter((t) => t.topic === 'travel'))
      course = record(course, task.id, false, 1);
    expect(queue('en', course, day).next.id).toBe('hello');
    expect(queue('en', course, day, 'travel').ready).toBe(0);
    expect(queue('en', course, day, 'travel', 1).next.id).not.toBe(queue('en', course, day, 'travel', 0).next.id);
    expect(queue('en', course, day + 1, 'travel').ready).toBe(3);
  });

  it('restarts reviews and dictation counts while keeping the plan and generated dictations', () => {
    const batch = {
      id: 'de44c20e-7821-4f20-a243-481e82023fb0',
      situation: 'No aeroporto',
      level: 'A1' as const,
      items: ['I have a new map.', 'Where is the station?', 'The train is late.'].map((phrase) => ({
        phrase,
        cue: 'Exemplo',
        transfer: 'Aplica o exemplo.',
      })),
    };
    const progress: Course = {
      level: 'A1',
      goal: 'B2',
      assessment: { at: 5, levels: { Reading: 'A1' }, enabled: true },
      dictationDays: [{ day: '2027-01-02', attempted: 2, first: 1, recovered: 1 }],
      batches: [batch],
      reviews: {
        hello: { due: day, streak: 2 },
        [english.A1[0]!.id]: { due: day, streak: 3 },
      },
    };
    const restarted = restartStudy(progress);
    expect(restarted.reviews).toEqual({});
    expect(restarted.dictationDays).toBeUndefined();
    expect(restarted.level).toBe('A1');
    expect(restarted.goal).toBe('B2');
    expect(restarted.assessment).toEqual(progress.assessment);
    expect(restarted.batches).toEqual(progress.batches);
    expect(studySchema.parse({ target: 'en', courses: { en: restarted } }).courses.en).toEqual(restarted);
    expect(queue('en', restarted, 1).next.id).toBe(english.A1[0]!.id);
  });

  it('includes study settings in backups and rejects invalid goals', () => {
    expect(PREFERENCE_KEYS).toContain(STUDY_KEY);
    const plan = { target: 'en', courses: { en: record(starter, 'hello', false, 0) } };
    expect(studySchema.parse(plan)).toEqual(plan);
    plan.courses.en.level = 'C2';
    expect(studySchema.safeParse(plan).success).toBe(false);
  });
});
