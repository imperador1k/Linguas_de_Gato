import type { DateRange, LearningSnapshot, StudyLevel } from '@ldg/shared';

// Count distinct work, not the number of events generated while doing it.
export function levelPractice(data: LearningSnapshot, range: DateRange, level: StudyLevel) {
  const within = (time: number | null) => time !== null && time < range.to && (range.from === null || time >= range.from);
  const reading = new Set(
    data.readingTexts.filter((t) => t.level === level && within(t.progress.completedAt)).map((t) => t.id),
  );
  for (const set of data.readingQuestionSets) {
    if (set.level === level && within(set.submittedAt)) reading.add(set.textId);
  }
  return {
    Listening: new Set(data.listeningExerciseSets.filter((s) => s.level === level && within(s.submittedAt)).map((s) => s.id))
      .size,
    Reading: reading.size,
    Speaking: new Set(data.speakingAttempts.filter((s) => s.prompt.level === level && within(s.createdAt)).map((s) => s.id))
      .size,
    Writing: new Set(
      data.writingAttempts.filter((w) => w.task.level === level && within(w.submittedAt)).map((w) => w.taskId),
    ).size,
    Grammar: new Set(
      data.grammarSets.filter((g) => g.set.level === level && g.history.some((r) => within(r.checkedAt))).map((g) => g.id),
    ).size,
  };
}
