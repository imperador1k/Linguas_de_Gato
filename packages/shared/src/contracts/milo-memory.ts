import { z } from 'zod';

/**
 * Milo's local memory: facts the learner chooses to be remembered across
 * conversations. The Speaking mentor is planned; this contract lets Settings
 * validate local data and lets the future mentor read one stable shape.
 */

export const MILO_MEMORY_STORAGE_KEY = 'ldg.milo.memory';
export const MILO_MEMORY_VERSION = 1;
export const MILO_MEMORY_LIMITS = {
  maxEntries: 100,
  maxTextChars: 300,
} as const;

/** One memory is one line of fact: collapse whitespace, including pasted line breaks. */
export function normaliseMiloMemoryText(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

const memoryTextSchema = z
  .string()
  .max(1_000)
  .transform(normaliseMiloMemoryText)
  .pipe(z.string().min(1).max(MILO_MEMORY_LIMITS.maxTextChars));

export const miloMemoryItemSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    text: memoryTextSchema,
    createdAt: z.number().int().nonnegative(),
    updatedAt: z.number().int().nonnegative(),
  })
  .strict();
export type MiloMemoryItem = z.infer<typeof miloMemoryItemSchema>;

export const miloMemorySchema = z
  .object({
    version: z.literal(MILO_MEMORY_VERSION),
    enabled: z.boolean(),
    items: z.array(miloMemoryItemSchema).max(MILO_MEMORY_LIMITS.maxEntries),
  })
  .strict();

export interface MiloMemory {
  readonly version: typeof MILO_MEMORY_VERSION;
  readonly enabled: boolean;
  readonly items: readonly MiloMemoryItem[];
}

export const EMPTY_MILO_MEMORY: MiloMemory = { version: MILO_MEMORY_VERSION, enabled: true, items: [] };

function itemKey(text: string): string {
  return normaliseMiloMemoryText(text).toLowerCase();
}

/**
 * Reads stored or backup data conservatively: valid entries survive a
 * damaged neighbour, duplicate ids or texts are dropped, and anything else
 * falls back to an empty, enabled memory.
 */
export function parseMiloMemory(raw: string | null): MiloMemory {
  if (!raw) return EMPTY_MILO_MEMORY;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return EMPTY_MILO_MEMORY;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return EMPTY_MILO_MEMORY;
  const record = parsed as Record<string, unknown>;
  if (record.version !== MILO_MEMORY_VERSION) return EMPTY_MILO_MEMORY;
  const enabled = typeof record.enabled === 'boolean' ? record.enabled : true;
  const rawItems = Array.isArray(record.items) ? record.items : [];
  const items: MiloMemoryItem[] = [];
  const ids = new Set<string>();
  const texts = new Set<string>();
  for (const candidate of rawItems) {
    if (items.length >= MILO_MEMORY_LIMITS.maxEntries) break;
    const result = miloMemoryItemSchema.safeParse(candidate);
    if (!result.success) continue;
    const item = result.data;
    const key = itemKey(item.text);
    if (ids.has(item.id) || texts.has(key)) continue;
    ids.add(item.id);
    texts.add(key);
    items.push(item);
  }
  return { version: MILO_MEMORY_VERSION, enabled, items };
}

export type MiloMemoryMutation =
  | 'added'
  | 'updated'
  | 'unchanged'
  | 'removed'
  | 'enabled'
  | 'cleared'
  | 'empty'
  | 'too_long'
  | 'duplicate'
  | 'full'
  | 'not_found';

export interface MiloMemoryChange {
  readonly memory: MiloMemory;
  readonly result: MiloMemoryMutation;
}

type TextCheck = { readonly ok: true; readonly text: string } | { readonly ok: false; readonly result: 'empty' | 'too_long' | 'duplicate' };

function checkText(state: MiloMemory, text: string, ignoreId?: string): TextCheck {
  const normalised = normaliseMiloMemoryText(text);
  if (!normalised) return { ok: false, result: 'empty' };
  if (normalised.length > MILO_MEMORY_LIMITS.maxTextChars) return { ok: false, result: 'too_long' };
  const key = normalised.toLowerCase();
  const duplicate = state.items.some((item) => item.id !== ignoreId && itemKey(item.text) === key);
  return duplicate ? { ok: false, result: 'duplicate' } : { ok: true, text: normalised };
}

export function addMiloMemory(state: MiloMemory, text: string, id: string, now: number): MiloMemoryChange {
  const checked = checkText(state, text);
  if (!checked.ok) return { memory: state, result: checked.result };
  if (state.items.length >= MILO_MEMORY_LIMITS.maxEntries) return { memory: state, result: 'full' };
  const cleanId = id.trim().slice(0, 64);
  if (!cleanId || state.items.some((item) => item.id === cleanId)) return { memory: state, result: 'unchanged' };
  return {
    memory: { ...state, items: [...state.items, { id: cleanId, text: checked.text, createdAt: now, updatedAt: now }] },
    result: 'added',
  };
}

export function updateMiloMemory(state: MiloMemory, id: string, text: string, now: number): MiloMemoryChange {
  const existing = state.items.find((item) => item.id === id);
  if (!existing) return { memory: state, result: 'not_found' };
  const checked = checkText(state, text, id);
  if (!checked.ok) return { memory: state, result: checked.result };
  if (existing.text === checked.text) return { memory: state, result: 'unchanged' };
  return {
    memory: {
      ...state,
      items: state.items.map((item) => (item.id === id ? { ...item, text: checked.text, updatedAt: now } : item)),
    },
    result: 'updated',
  };
}

export function removeMiloMemory(state: MiloMemory, id: string): MiloMemoryChange {
  if (!state.items.some((item) => item.id === id)) return { memory: state, result: 'not_found' };
  return { memory: { ...state, items: state.items.filter((item) => item.id !== id) }, result: 'removed' };
}

export function setMiloMemoryEnabled(state: MiloMemory, enabled: boolean): MiloMemoryChange {
  if (state.enabled === enabled) return { memory: state, result: 'unchanged' };
  return { memory: { ...state, enabled }, result: 'enabled' };
}

export function clearMiloMemory(state: MiloMemory): MiloMemoryChange {
  if (state.items.length === 0) return { memory: state, result: 'unchanged' };
  return { memory: { ...state, items: [] }, result: 'cleared' };
}

/** What the Speaking mentor may be given: nothing when memories are turned off. */
export function memoriesForMilo(state: MiloMemory): readonly string[] {
  return state.enabled ? state.items.map((item) => item.text) : [];
}
