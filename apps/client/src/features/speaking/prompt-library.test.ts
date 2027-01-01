import { SPEAKING_CATEGORIES, speakingPromptSchema } from '@ldg/shared';
import { describe, expect, it } from 'vitest';
import { PROMPT_LIBRARY, findLibraryPrompt, toSpeakingPrompt } from './prompt-library';

describe('PROMPT_LIBRARY', () => {
  it('has unique ids and stays small and curated', () => {
    const ids = PROMPT_LIBRARY.map((prompt) => prompt.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(PROMPT_LIBRARY.length).toBeLessThanOrEqual(20);
  });

  it('covers every category at both B2 and C1', () => {
    for (const category of SPEAKING_CATEGORIES) {
      for (const level of ['B2', 'C1'] as const) {
        expect(PROMPT_LIBRARY.some((prompt) => prompt.category === category && prompt.level === level), `${category} ${level}`).toBe(true);
      }
    }
  });

  it('produces prompts that pass the assessment request limits', () => {
    for (const prompt of PROMPT_LIBRARY) {
      expect(speakingPromptSchema.safeParse(toSpeakingPrompt(prompt)).success, prompt.id).toBe(true);
      expect(prompt.structure.length).toBeGreaterThan(0);
    }
  });

  it('finds prompts by id', () => {
    expect(findLibraryPrompt('work-remote-or-office')?.level).toBe('B2');
    expect(findLibraryPrompt('nope')).toBeUndefined();
  });
});

it('offers two complete three-turn C2 role plays with distinct prompts', () => {
  const turns = PROMPT_LIBRARY.filter(task => task.level === 'C2');
  const starts = turns.filter(task => !turns.some(other => other.nextPromptId === task.id));
  expect(starts).toHaveLength(2);
  const seen = new Set<string>();
  for (const start of starts) {
    let current = start;
    for (let turn = 0; turn < 3; turn++) {
      expect(seen.has(current.id)).toBe(false);
      seen.add(current.id);
      if (turn < 2) current = turns.find(task => task.id === current.nextPromptId)!;
      else expect(current.nextPromptId).toBeUndefined();
    }
  }
  expect(seen.size).toBe(turns.length);
});
