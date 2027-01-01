import { afterEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_LEARNING_FOCUS, LEARNING_FOCUS_STORAGE_KEY } from '@ldg/shared';
import { parseLearningFocus, setLearningFocusCategories } from './learning-focus';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('stored learning focus', () => {
  it('uses an empty focus when nothing is stored or the value is invalid', () => {
    expect(parseLearningFocus(null)).toEqual(EMPTY_LEARNING_FOCUS);
    expect(parseLearningFocus('not json')).toEqual(EMPTY_LEARNING_FOCUS);
    expect(parseLearningFocus(JSON.stringify({ version: 1, categories: ['unknown'] }))).toEqual(EMPTY_LEARNING_FOCUS);
  });

  it('restores a valid focus preference from its versioned JSON', () => {
    const focus = { version: 1, categories: ['prepositions', 'coherence'] };
    expect(parseLearningFocus(JSON.stringify(focus))).toEqual(focus);
    expect(LEARNING_FOCUS_STORAGE_KEY).toBe('ldg.learning.focus');
  });

  it('saves valid selections locally and refuses more than two', () => {
    const values = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
      },
    });

    expect(setLearningFocusCategories(['prepositions', 'coherence'])).toBe(true);
    expect(parseLearningFocus(values.get(LEARNING_FOCUS_STORAGE_KEY) ?? null)).toEqual({ version: 1, categories: ['prepositions', 'coherence'] });
    expect(setLearningFocusCategories(['prepositions', 'coherence', 'articles'])).toBe(false);
    expect(values.get(LEARNING_FOCUS_STORAGE_KEY)).toBe(JSON.stringify({ version: 1, categories: ['prepositions', 'coherence'] }));
  });
});
