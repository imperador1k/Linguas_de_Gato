import { describe, it, expect } from 'vitest';
import { STUDY_LEVELS, studySchema } from '@ldg/shared';
import { english, tested } from './english';
import { blank, probe, results } from './check';
import { buildSteps } from '../daily/planner';

describe('adaptive English check', () => {
  it('places every consistent response pattern independently, including split pairs', () => {
    for (const skill of tested) {
      const bands = Object.values(english[skill]);
      for (const [rank, level] of STUDY_LEVELS.entries()) {
        const answers: number[] = [];
        while (answers.length <= 9) {
          const { item, level: estimate } = probe('en', skill, answers);
          if (!item) {
            expect(estimate).toBe(level);
            break;
          }
          const band = bands.findIndex((items) => items.includes(item));
          expect(band).toBeGreaterThanOrEqual(0);
          expect(new Set(item.options).size).toBe(3);
          expect(!!item.audio).toBe(skill === 'Listening');
          const offset = bands[band]!.indexOf(item);
          answers.push(offset === 0 || (offset === 2 && band < rank) ? item.answer : -1);
        }
        expect(answers.length).toBeLessThanOrEqual(9);
      }
    }
  });
  it('keeps skipped skills and self-ratings out of the overall suggestion', () => {
    const state = blank();
    state.ratings = { Writing: 'C2', Speaking: 'C2' };
    state.answers = { Grammar: [-1, -1, -1, -1], Reading: [-1, -1, -1, -1] };
    state.skipped = ['Listening'];
    expect(results('en', state).suggested).toBeUndefined();
    state.answers.Vocabulary = [-1, -1, -1, -1];
    const r = results('en', state);
    expect(r.suggested).toBe('Pre-A1');
    expect(r.levels.Listening).toBeUndefined();
    expect(r.next).toBeUndefined();
  });
  it('supports old study data and prioritises a weaker skill without displacing reviews', () => {
    const old = { level: 'C1', goal: 'C2', reviews: {} };
    expect(studySchema.parse({ target: 'en', courses: { en: old } }).courses.en).toEqual(old);
    const context = {
      level: 'C1',
      levels: { Speaking: 'B1', Reading: 'B2' },
      review: 0,
      train: 0,
      goals: 0,
      recall: false,
      work: [],
      weekday: 0,
    } as const;
    expect(buildSteps(15, context)[0]?.prioritySkill).toBe('Speaking');
    expect(buildSteps(15, { ...context, recall: true })[0]?.kind).toBe('recall');
  });
});
