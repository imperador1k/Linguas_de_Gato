import { z } from 'zod';
import { LEARNING_CATEGORIES } from '../learning/taxonomy.js';

export const LEARNING_FOCUS_STORAGE_KEY = 'ldg.learning.focus';
export const LEARNING_FOCUS_MAX_CATEGORIES = 2;

export const learningFocusSchema = z
  .object({
    version: z.literal(1),
    categories: z
      .array(z.enum(LEARNING_CATEGORIES))
      .max(LEARNING_FOCUS_MAX_CATEGORIES)
      .refine((categories) => new Set(categories).size === categories.length),
  })
  .strict();

export type LearningFocus = z.infer<typeof learningFocusSchema>;

export const EMPTY_LEARNING_FOCUS: LearningFocus = { version: 1, categories: [] };
