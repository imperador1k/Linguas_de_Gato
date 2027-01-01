import { z } from 'zod';
import { CEFR_LEVELS, languageCodeSchema } from '../domain/languages.js';

export const STUDY_KEY = 'ldg.study.v1';
export const STUDY_LEVELS = ['Pre-A1', ...CEFR_LEVELS] as const;
export type StudyLevel = (typeof STUDY_LEVELS)[number];
const review = z
  .object({
    due: z.number().int().nonnegative().max(8640000000000000),
    streak: z.number().int().min(0).max(4),
  })
  .strict();
export const STUDY_SKILLS = ['Grammar', 'Vocabulary', 'Reading', 'Listening', 'Writing', 'Speaking'] as const;
export type StudySkill = (typeof STUDY_SKILLS)[number];
const assessment = z
  .object({
    at: z.number().int().nonnegative(),
    levels: z.partialRecord(z.enum(STUDY_SKILLS), z.enum(STUDY_LEVELS)),
    enabled: z.boolean(),
  })
  .strict();
const course = z
  .object({
    level: z.enum(STUDY_LEVELS),
    goal: z.enum(CEFR_LEVELS),
    assessment: assessment.optional(),
    reviews: z.record(z.string().regex(/^[a-z][a-z0-9-]{0,60}$/), review),
  })
  .strict()
  .refine((c) => STUDY_LEVELS.indexOf(c.level) <= STUDY_LEVELS.indexOf(c.goal));

export const studySchema = z
  .object({
    target: languageCodeSchema,
    courses: z.partialRecord(languageCodeSchema, course),
  })
  .strict();
export type Study = z.infer<typeof studySchema>;
export type Course = z.infer<typeof course>;
