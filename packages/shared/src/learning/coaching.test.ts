import { describe, expect, it } from 'vitest';
import { conversationOpening, type MiloTarget } from '../contracts/speaking.js';
import { CATEGORY_INFO, LEARNING_CATEGORIES } from './taxonomy.js';
import { hasCoachingQuestion } from './coaching.js';
import { trainingOptionsFor } from './training.js';

describe('Milo coaching', () => {
  const target: MiloTarget = { kind: 'grammar', focus: 'Conditionals' };

  it('only uses authored questions for supported grammar goals in free chat', () => {
    const ordinary = conversationOpening('friends', 'C1');
    expect(conversationOpening('friends', 'C1', { ...target, focus: 'An arbitrary user goal' })).toBe(ordinary);
    expect(conversationOpening('friends', 'C1', { ...target, kind: 'phrase' })).toBe(ordinary);
    expect(conversationOpening('interview', 'C1', target)).toBe(conversationOpening('interview', 'C1'));
    for (const level of ['A1', 'A2'] as const) {
      expect(conversationOpening('friends', level, target)).toBe(conversationOpening('friends', level));
    }
  });

  it('keeps questions aligned with the learning taxonomy and adapts to level', () => {
    const supported = LEARNING_CATEGORIES.filter(hasCoachingQuestion);
    expect(supported).toContain('conditionals');
    for (const category of supported) {
      expect(trainingOptionsFor(category).length).toBeGreaterThan(0);
      const goal = { ...target, focus: CATEGORY_INFO[category].label };
      const basic = conversationOpening('friends', 'B1', goal);
      const advanced = conversationOpening('friends', 'C1', goal);
      expect(basic).not.toBe(advanced);
      expect(advanced).not.toBe(conversationOpening('friends', 'C1'));
    }
  });
});
