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
// Bound the collection so reviews and generated practice fit the backup preference limit.
export const MAX_GUIDED_BATCHES = 30;
const line = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\p{Cc}<>]+$/u);
export const dictationRequestSchema = z
  .object({
    level: z.enum(STUDY_LEVELS),
    situation: line(100),
  })
  .strict();
const dictationItem = z
  .object({
    phrase: line(100)
      .regex(/^[a-zA-Z ,.!?'’–-]+$/)
      .regex(/[a-zA-Z]/),
    cue: line(150),
    transfer: line(160),
  })
  .strict()
  .refine((item) => item.phrase.toLowerCase() !== item.cue.toLowerCase());

export function phraseKey(value: string) {
  return value
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[.!?,]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}
export const dictationResponseSchema = z
  .object({
    items: z
      .array(dictationItem)
      .length(3)
      .refine((items) => new Set(items.map((item) => phraseKey(item.phrase))).size === items.length),
  })
  .strict();
export const dictationBatchSchema = dictationRequestSchema
  .extend({
    id: z.uuid(),
    items: dictationResponseSchema.shape.items,
  })
  .strict();
export type DictationRequest = z.infer<typeof dictationRequestSchema>;
export type DictationResponse = z.infer<typeof dictationResponseSchema>;
export type DictationBatch = z.infer<typeof dictationBatchSchema>;
const dictationDay = z
  .object({
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    attempted: z.number().int().nonnegative(),
    first: z.number().int().nonnegative(),
    recovered: z.number().int().nonnegative(),
  })
  .strict()
  .refine((row) => row.first + row.recovered <= row.attempted);
const course = z
  .object({
    level: z.enum(STUDY_LEVELS),
    goal: z.enum(CEFR_LEVELS),
    assessment: assessment.optional(),
    firstWeek: z
      .object({
        results: z.array(z.enum(['guided', 'help', 'solo'])).max(21),
        assisted: z.boolean().optional(),
      })
      .strict()
      .optional(),
    dictationDays: z.array(dictationDay).max(28).optional(),
    batches: z
      .array(dictationBatchSchema)
      .max(MAX_GUIDED_BATCHES)
      .refine((rows) => new Set(rows.map((r) => r.id)).size === rows.length)
      .optional(),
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
