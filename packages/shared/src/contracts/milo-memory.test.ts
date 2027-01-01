import { describe, expect, it } from 'vitest';
import {
  EMPTY_MILO_MEMORY,
  MILO_MEMORY_LIMITS,
  MILO_MEMORY_VERSION,
  addMiloMemory,
  clearMiloMemory,
  memoriesForMilo,
  normaliseMiloMemoryText,
  parseMiloMemory,
  removeMiloMemory,
  setMiloMemoryEnabled,
  updateMiloMemory,
  type MiloMemory,
} from './milo-memory.js';

function item(id: string, text: string, at = 100) {
  return { id, text, createdAt: at, updatedAt: at };
}

function state(...items: ReturnType<typeof item>[]): MiloMemory {
  return { version: MILO_MEMORY_VERSION, enabled: true, items };
}

describe('Milo memory', () => {
  it('normalises whitespace and keeps one fact per entry', () => {
    expect(normaliseMiloMemoryText('  I live   in\nPorto.  ')).toBe('I live in Porto.');
    const parsed = parseMiloMemory(JSON.stringify({ version: 1, enabled: true, items: [item('a', '  I live \n in Porto. ')] }));
    expect(parsed.items[0]?.text).toBe('I live in Porto.');
  });

  it('adds, edits and removes memories while keeping timestamps', () => {
    const added = addMiloMemory(EMPTY_MILO_MEMORY, 'I am preparing for C1 Advanced.', 'a1', 100);
    expect(added.result).toBe('added');
    expect(added.memory.items).toEqual([item('a1', 'I am preparing for C1 Advanced.', 100)]);
    const edited = updateMiloMemory(added.memory, 'a1', 'I am preparing for C2 Proficiency.', 200);
    expect(edited.result).toBe('updated');
    expect(edited.memory.items[0]).toEqual({ id: 'a1', text: 'I am preparing for C2 Proficiency.', createdAt: 100, updatedAt: 200 });
    expect(removeMiloMemory(edited.memory, 'a1')).toMatchObject({ result: 'removed', memory: { items: [] } });
    expect(removeMiloMemory(edited.memory, 'missing').result).toBe('not_found');
  });

  it('rejects empty, too long, duplicate and missing memories', () => {
    const base = state(item('a1', 'I prefer British spelling.'));
    expect(addMiloMemory(base, '   ', 'a2', 1).result).toBe('empty');
    expect(addMiloMemory(base, 'x'.repeat(MILO_MEMORY_LIMITS.maxTextChars + 1), 'a2', 1).result).toBe('too_long');
    expect(addMiloMemory(base, '  i prefer british spelling. ', 'a2', 1).result).toBe('duplicate');
    expect(updateMiloMemory(base, 'a1', 'I prefer British spelling.', 2).result).toBe('unchanged');
    expect(updateMiloMemory(base, 'a1', '   ', 2).result).toBe('empty');
    expect(updateMiloMemory(base, 'missing', 'New fact', 2).result).toBe('not_found');
  });

  it('stops at the entry limit and clears without changing the enabled choice', () => {
    const full = state(...Array.from({ length: MILO_MEMORY_LIMITS.maxEntries }, (_, index) => item(`id-${index}`, `Fact ${index}`)));
    expect(addMiloMemory(full, 'One more fact', 'extra', 1).result).toBe('full');
    const disabled = setMiloMemoryEnabled(state(item('a1', 'Fact')), false);
    expect(disabled.result).toBe('enabled');
    expect(clearMiloMemory(disabled.memory)).toMatchObject({ result: 'cleared', memory: { enabled: false, items: [] } });
  });

  it('gives the mentor no memories while the switch is off', () => {
    const saved = state(item('a1', 'I work in healthcare.'), item('a2', 'I want to sound more natural.'));
    expect(memoriesForMilo(saved)).toEqual(['I work in healthcare.', 'I want to sound more natural.']);
    expect(memoriesForMilo({ ...saved, enabled: false })).toEqual([]);
  });

  it('salvages valid stored entries and ignores damaged or duplicate ones', () => {
    const raw = JSON.stringify({
      version: 1,
      enabled: false,
      items: [
        item('a1', 'First fact'),
        { id: 'bad', text: '', createdAt: 1, updatedAt: 1 },
        item('a1', 'Duplicate id'),
        item('a2', '  first   fact '),
        item('a3', 'x'.repeat(MILO_MEMORY_LIMITS.maxTextChars + 1)),
        { ...item('a4', 'Extra field'), injected: true },
        item('a5', 'Second fact'),
      ],
    });
    const parsed = parseMiloMemory(raw);
    expect(parsed.enabled).toBe(false);
    expect(parsed.items.map((entry) => entry.text)).toEqual(['First fact', 'Second fact']);
  });

  it('falls back to an empty, enabled memory for missing or foreign values', () => {
    expect(parseMiloMemory(null)).toEqual(EMPTY_MILO_MEMORY);
    expect(parseMiloMemory('not json')).toEqual(EMPTY_MILO_MEMORY);
    expect(parseMiloMemory('[]')).toEqual(EMPTY_MILO_MEMORY);
    expect(parseMiloMemory(JSON.stringify({ version: 2, enabled: false, items: [item('a', 'Fact')] }))).toEqual(EMPTY_MILO_MEMORY);
    expect(parseMiloMemory(JSON.stringify({ version: 1, enabled: 'nope', items: [] }))).toEqual(EMPTY_MILO_MEMORY);
    expect(parseMiloMemory(JSON.stringify({ version: 1, enabled: true, items: [] }))).toEqual(EMPTY_MILO_MEMORY);
  });
});
