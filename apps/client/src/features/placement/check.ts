import {
  CEFR_LEVELS,
  STUDY_LEVELS,
  STUDY_SKILLS,
  type LanguageCode,
  type StudyLevel,
  type StudySkill,
} from '@ldg/shared';
import { z } from 'zod';
import { english, tested, type Tested } from './english';

const packs: Record<LanguageCode, typeof english> = { en: english };
export const attempts = z.object({
  answers: z.partialRecord(z.enum(tested), z.array(z.number().int().min(-1).max(2)).max(9)),
  ratings: z.partialRecord(z.enum(['Writing', 'Speaking']), z.enum(STUDY_LEVELS)),
  skipped: z.array(z.enum(STUDY_SKILLS)).max(6),
});
export type Attempt = z.infer<typeof attempts>;
export type Levels = Partial<Record<StudySkill, StudyLevel>>;
export function blank(): Attempt {
  return { answers: {}, ratings: {}, skipped: [] };
}

// Search the six bands independently. A split pair needs a third, deciding item.
export function probe(language: LanguageCode, skill: Tested, answers: number[]) {
  let low = 0,
    high = CEFR_LEVELS.length as number,
    index = 0,
    correct = 0;
  while (low < high) {
    const band = Math.ceil((low + high) / 2);
    const level = CEFR_LEVELS[band - 1]!;
    let hits = 0,
      misses = 0;
    for (const item of packs[language][skill][level]) {
      const answer = answers[index++];
      if (answer === undefined) return { item, correct, level: undefined };
      if (item.answer === answer) {
        hits++;
        correct++;
      } else misses++;
      if (hits === 2 || misses === 2) break;
    }
    if (hits === 2) low = band;
    else high = band - 1;
  }
  return { level: STUDY_LEVELS[low]!, correct, item: undefined };
}

export function results(language: LanguageCode, attempt: Attempt) {
  const levels: Levels = {};
  for (const skill of STUDY_SKILLS) {
    if (attempt.skipped.includes(skill)) continue;
    const value =
      skill === 'Writing' || skill === 'Speaking'
        ? attempt.ratings[skill]
        : probe(language, skill, attempt.answers[skill] ?? []).level;
    if (value) levels[skill] = value;
  }
  const scores = tested
    .flatMap((skill) => (levels[skill] ? [STUDY_LEVELS.indexOf(levels[skill]!)] : []))
    .sort((a, b) => a - b);
  const suggested = scores.length >= 3 ? STUDY_LEVELS[scores[Math.floor((scores.length - 1) / 2)]!] : undefined;
  const next = STUDY_SKILLS.find((skill) => !levels[skill] && !attempt.skipped.includes(skill));
  return { levels, suggested, next };
}
