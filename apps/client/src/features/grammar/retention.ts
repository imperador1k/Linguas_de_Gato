import type { GrammarSet, GrammarSetRecord } from '@ldg/shared';

type Review = NonNullable<GrammarSetRecord['retention']>;
type Trial = NonNullable<Review['trial']>;
export const dueAt = (review: Review) => review.startedAt + 7 * 86400000;
export const reviewPath = (row: GrammarSetRecord) => '/grammar/sets/' + encodeURIComponent(row.id) + '?review=week';

export function reviews(rows: readonly GrammarSetRecord[]) {
  return rows.flatMap((row) => (row.retention ? [{ row, review: row.retention }] : [])).sort((a, b) => dueAt(a.review) - dueAt(b.review));
}

export function dueReviews(rows: readonly GrammarSetRecord[], now: number) {
  return reviews(rows).filter(({ review }) => !review.trial?.answer && dueAt(review) <= now);
}

function key(text: string) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

export function freshChoice(source: GrammarSet, generated: GrammarSet) {
  if (source.topic !== generated.topic || source.level !== generated.level) return;
  const seen = new Set(source.questions.map((q) => key(q.prompt)));
  return generated.questions.find(
    (q): q is Trial['question'] =>
      q.type === 'multiple_choice' &&
      !!key(q.prompt) &&
      !seen.has(key(q.prompt)) &&
      q.correctOptionIndex < q.options.length &&
      new Set(q.options.map(key)).size === q.options.length,
  );
}

type Action = { kind: 'prepare'; question: Trial['question'] } | { kind: 'hint' } | { kind: 'answer'; index: number };

export function updateReview(row: GrammarSetRecord, action: Action, now: number) {
  const review = row.retention;
  if (!review || now < dueAt(review) || review.trial?.answer) return row;
  let trial = review.trial;
  if (action.kind === 'prepare') {
    if (trial) return row;
    trial = { question: action.question, helped: false, answer: null };
  } else {
    if (!trial) return row;
    if (action.kind === 'hint') trial = { ...trial, helped: true };
    else {
      if (!Number.isInteger(action.index) || !trial.question.options[action.index]) return row;
      trial = { ...trial, answer: { index: action.index, at: now } };
    }
  }
  return { ...row, updatedAt: now, retention: { ...review, trial } };
}

export function outcome(review: Review, now: number) {
  const { trial } = review;
  if (!trial?.answer) return now < dueAt(review) ? 'Scheduled' : 'Ready to review';
  const correct = trial.answer.index === trial.question.correctOptionIndex;
  return (correct ? 'Correct' : 'Incorrect') + (trial.helped ? ' with help' : ' without help');
}
