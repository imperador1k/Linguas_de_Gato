import { describe, expect, it } from 'vitest';
import { LEARNING_FOCUS_MAX_CATEGORIES, LEARNING_FOCUS_STORAGE_KEY, learningFocusSchema } from './learning-focus.js';
import { PREFERENCE_KEYS } from './backup.js';

describe('learner-selected focus preference', () => {
  it('accepts up to two distinct learning categories', () => {
    expect(learningFocusSchema.safeParse({ version: 1, categories: ['prepositions', 'coherence'] }).success).toBe(true);
    expect(LEARNING_FOCUS_MAX_CATEGORIES).toBe(2);
  });

  it('rejects duplicate, excessive, unknown, and malformed categories', () => {
    expect(learningFocusSchema.safeParse({ version: 1, categories: ['prepositions', 'prepositions'] }).success).toBe(false);
    expect(learningFocusSchema.safeParse({ version: 1, categories: ['articles', 'coherence', 'spelling'] }).success).toBe(false);
    expect(learningFocusSchema.safeParse({ version: 1, categories: ['made_up'] }).success).toBe(false);
    expect(learningFocusSchema.safeParse({ version: 2, categories: [] }).success).toBe(false);
  });

  it('includes the focus preference in local backups', () => {
    expect(PREFERENCE_KEYS).toContain(LEARNING_FOCUS_STORAGE_KEY);
  });
});
