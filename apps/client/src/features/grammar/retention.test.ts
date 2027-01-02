import { describe, it, expect } from 'vitest';
import { BACKUP_STORES, checkGrammarSet, retryGrammarSet, type GrammarSetRecord } from '@ldg/shared';
import { dueReviews, freshChoice, outcome, updateReview } from './retention';

const q = {
  type: 'multiple_choice' as const,
  id: '1',
  prompt: 'If I ___ rich',
  options: ['were', 'are', 'has'],
  correctOptionIndex: 0,
  rule: 'Use were.',
  explanation: 'Hypothetical.',
  distractorExplanations: ['', 'Wrong tense', 'Wrong verb'],
};
const question = { ...q, prompt: 'If I ___ your manager' };
const row: GrammarSetRecord = {
  id: 'a',
  version: 1,
  model: 'fake',
  discarded: 0,
  types: ['multiple_choice'],
  createdAt: 1,
  updatedAt: 1,
  checkedAt: null,
  reviews: [],
  history: [],
  answers: [{ kind: 'choice', questionId: '2', selectedIndex: 1 }],
  set: {
    level: 'B2',
    topic: 'conditionals',
    title: 'Conditionals',
    instructions: 'Choose.',
    questions: [q, { ...q, id: '2', prompt: 'If he ___ here' }],
  },
};
const checked = checkGrammarSet(row, 10);
const due = 10 + 7 * 86400000;
const prepare = { kind: 'prepare' as const, question };
const ready = updateReview(checked, prepare, due);
const backup = BACKUP_STORES.grammarSets.schema;

describe('weekly grammar review', () => {
  it('restores legacy rows, skips empty rounds and preserves the first non-empty score across retries', () => {
    expect(backup.parse(row)).toEqual(row);
    expect(checkGrammarSet({ ...row, answers: [] }, 9).retention).toBeUndefined();
    expect(checked.retention).toMatchObject({ answered: 1, correct: 0, missedId: '2' });
    expect(checkGrammarSet({ ...retryGrammarSet(checked, 20), answers: row.answers }, 30).retention).toEqual(checked.retention);
  });
  it('queues each set once, oldest first, only after seven days', () => {
    expect(dueReviews([], due)).toEqual([]);
    expect(dueReviews([checked], due - 1)).toEqual([]);
    expect(updateReview(checked, prepare, due - 1)).toBe(checked);
    const later = checkGrammarSet({ ...row, id: 'b' }, 11);
    expect(dueReviews([later, checked], due + 1).map((item) => item.row.id)).toEqual(['a', 'b']);
    expect(updateReview(ready, prepare, due)).toBe(ready);
  });
  it('filters repeated prompts, invalid keys and mismatched topics', () => {
    const set = {
      ...row.set,
      questions: [
        { ...q, prompt: 'IF I ___ rich?' },
        { ...question, correctOptionIndex: 3 },
      ],
    };
    expect(freshChoice(row.set, set)).toBeUndefined();
    expect(freshChoice(row.set, { ...set, questions: [question], topic: 'inversion' })).toBeUndefined();
    expect(freshChoice(row.set, { ...set, questions: [...set.questions, question] })).toEqual(question);
  });
  it.each([
    [true, 0, 'Correct with help'],
    [false, 0, 'Correct without help'],
    [false, 1, 'Incorrect without help'],
  ] as const)('locks the first choice after backup (%s, %i)', (help, index, label) => {
    const saved = backup.parse(help ? updateReview(ready, { kind: 'hint' }, due) : ready);
    expect(dueReviews([saved], due)).toHaveLength(1);
    const result = updateReview(saved, { kind: 'answer', index }, due + 1);
    expect(outcome(backup.parse(result).retention!, due + 2)).toBe(label);
    expect(updateReview(result, { kind: 'answer', index: 2 }, due + 3)).toBe(result);
    expect(dueReviews([result], due + 3)).toEqual([]);
    expect(result.history).toEqual(checked.history);
  });
});
