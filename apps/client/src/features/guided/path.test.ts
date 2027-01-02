import { it, expect } from 'vitest';
import { type Course, STUDY_LEVELS } from '@ldg/shared';
import { practiceCourse } from './path';
import { practicePool, record } from './study';

it('keeps all seven pools independent, including after practising a weaker skill', () => {
  const profile: Course = {
    level: 'C2',
    goal: 'C2',
    reviews: {},
    assessment: { enabled: true, at: 1, levels: { Listening: 'A1' } },
  };
  const ids = STUDY_LEVELS.flatMap((level) => practicePool('en', { ...profile, level }).map((t) => t.id));
  expect(new Set(ids).size).toBe(126);
  const adapted = practiceCourse(profile, 'Listening')!;
  expect(adapted.level).toBe('A1');
  const id = practicePool('en', adapted)[0]!.id;
  const updated = record(profile, id, false, 2);
  expect(updated.level).toBe('C2');
  expect(updated.reviews[id]).toBeDefined();
  expect(practiceCourse(profile, 'untrusted')).toBe(profile);
  const disabled = { ...profile, assessment: { ...profile.assessment!, enabled: false } };
  expect(practiceCourse(disabled, 'Listening')).toBe(disabled);
});
