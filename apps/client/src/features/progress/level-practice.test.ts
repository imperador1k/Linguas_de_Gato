import { describe, expect, it } from 'vitest';
import { rangeFor, type LearningSnapshot } from '@ldg/shared';
import {
  emptySnapshot,
  grammarSet,
  listeningSet,
  readingSet,
  readingText,
  speakingAttempt,
  writingAttempt,
  NOW,
  DAY,
} from '../../../../../packages/shared/src/learning/fixtures.test-helpers';
import { levelPractice } from './level-practice';

describe('practice by exercise level', () => {
  const range = rangeFor('7d', NOW);
  const empty = { Listening: 0, Reading: 0, Writing: 0, Speaking: 0, Grammar: 0 };
  it('counts a completed C2 task in each module once, including a revision and a reading quiz', () => {
    const grammar = grammarSet('g', NOW, 'inversion', ['right']);
    grammar.set.level = 'C2';
    grammar.history.push({ ...grammar.history[0]!, checkedAt: NOW - 10 });
    const speaking = speakingAttempt('s', NOW, []);
    const writing = writingAttempt('w', NOW, []);
    const task = { ...writing.task, level: 'C2' as const };
    const data: LearningSnapshot = {
      ...emptySnapshot(),
      grammarSets: [grammar],
      listeningExerciseSets: [{ ...listeningSet('l', NOW, [true]), level: 'C2' }],
      readingTexts: [{ ...readingText('r', NOW), level: 'C2' }],
      readingQuestionSets: [{ ...readingSet('quiz', 'r', NOW, [{ type: 'detail', right: true }]), level: 'C2' }],
      speakingAttempts: [{ ...speaking, prompt: { ...speaking.prompt, level: 'C2' } }],
      writingAttempts: [
        { ...writing, task },
        { ...writing, task, id: 'revision' },
      ],
    };
    expect(levelPractice(data, range, 'C2')).toEqual({ Listening: 1, Reading: 1, Writing: 1, Speaking: 1, Grammar: 1 });
    expect(levelPractice(data, range, 'B2')).toEqual(empty);
    expect(levelPractice(data, rangeFor('7d', NOW + 8 * DAY), 'C2')).toEqual(empty);
  });
  it('ignores tasks without a level, unfinished sets and future results', () => {
    expect(
      levelPractice(
        {
          ...emptySnapshot(),
          readingTexts: [readingText('r', NOW)],
          listeningExerciseSets: [listeningSet('l', null, [true])],
          grammarSets: [grammarSet('g', null, 'inversion', [])],
          writingAttempts: [writingAttempt('w', NOW + 10, [])],
        },
        range,
        'C1',
      ),
    ).toEqual(empty);
  });
});
