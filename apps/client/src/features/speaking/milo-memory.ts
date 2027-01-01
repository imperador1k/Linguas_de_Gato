import {
  addPersonalSense, initialReviewState, personalSenseInputSchema, scheduleReview, vocabularyKey,
  type CallReview, type MiloGoal, type MiloTarget, type VocabularyEntry,
} from '@ldg/shared';
import { findEntry, type VocabularyRepository } from '../vocabulary/storage/vocabulary-repository';

export type SavedGoal = MiloGoal & { entryId: string };

export function savedGoals(entries: readonly VocabularyEntry[]): SavedGoal[] {
  return entries.flatMap(entry => (entry.miloGoals ?? []).map(goal => ({ ...goal, entryId: entry.id })))
    .sort((a, b) => a.schedule.dueAt - b.schedule.dueAt);
}

export async function remember(repo: VocabularyRepository, review: CallReview, target: MiloTarget, now = Date.now()) {
  const input = personalSenseInputSchema.safeParse({
    expression: review.phrase, translations: [review.meaning], example: review.example,
    partOfSpeech: '', alternatives: [], forms: [], notes: '',
  });
  if (!input.success || !vocabularyKey(review.phrase)) throw new Error('This suggestion does not fit a vocabulary card. Add a shorter version in Vocabulary.');
  const existing = await findEntry(repo, review.phrase);
  const merge = (current: VocabularyEntry | null): VocabularyEntry => {
    const { entry, outcome } = addPersonalSense(current, input.data, now, { entryId: crypto.randomUUID(), senseId: crypto.randomUUID() });
    if (outcome === 'full') throw new Error('This expression already has ten meanings.');
    const goals = entry.miloGoals ?? [];
    const previous = goals.find(goal => goal.kind === target.kind);
    if (previous) {
      if (previous.focus.toLowerCase() !== target.focus.toLowerCase()) throw new Error('This card already has a different goal of this kind. Manage it in Conversation practice.');
      return entry;
    }
    const schedule = { ...initialReviewState(now), dueAt: now + 3 * 86_400_000, step: 1 };
    return { ...entry, updatedAt: now, miloGoals: [...goals, { ...target, id: crypto.randomUUID(), schedule }] };
  };
  if (existing) {
    const updated = await repo.entries.update(existing.id, merge);
    if (!updated) throw new Error('This card was deleted. Try again.');
    return updated;
  }
  const created = merge(null);
  await repo.entries.put(created);
  return created;
}

/** One result per selected goal and conversation, even with two tabs or a repeated click. */
export async function recordResult(repo: VocabularyRepository, goal: SavedGoal, result: 'used' | 'retry', now = Date.now()) {
  const updated = await repo.entries.update(goal.entryId, entry => {
    const goals = entry.miloGoals ?? [];
    const current = goals.find(item => item.id === goal.id);
    if (!current || current.schedule.lastReviewedAt !== goal.schedule.lastReviewedAt) {
      throw new Error('This goal has changed. Start a new conversation to practise it again.');
    }
    const schedule = scheduleReview(current.schedule, result === 'used' ? 'good' : 'again', now);
    return { ...entry, updatedAt: now, miloGoals: goals.map(item => item.id === goal.id ? { ...item, schedule } : item) };
  });
  const next = updated?.miloGoals?.find(item => item.id === goal.id);
  if (!next) throw new Error('This goal is no longer available.');
  return next.schedule.dueAt;
}

export async function forget(repo: VocabularyRepository, goal: SavedGoal) {
  await repo.entries.update(goal.entryId, entry => ({
    ...entry, updatedAt: Date.now(), miloGoals: entry.miloGoals?.filter(item => item.id !== goal.id) ?? [],
  }));
}
