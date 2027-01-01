import { EMPTY_LEARNING_FOCUS, LEARNING_FOCUS_STORAGE_KEY, learningFocusSchema, type LearningCategory, type LearningFocus } from '@ldg/shared';
import { useSyncExternalStore } from 'react';

export function parseLearningFocus(raw: string | null): LearningFocus {
  if (!raw) return EMPTY_LEARNING_FOCUS;
  try {
    const parsed: unknown = JSON.parse(raw);
    const result = learningFocusSchema.safeParse(parsed);
    return result.success ? result.data : EMPTY_LEARNING_FOCUS;
  } catch {
    return EMPTY_LEARNING_FOCUS;
  }
}

function readFocus(): LearningFocus {
  try {
    return parseLearningFocus(window.localStorage.getItem(LEARNING_FOCUS_STORAGE_KEY));
  } catch {
    return EMPTY_LEARNING_FOCUS;
  }
}

let current: LearningFocus | null = null;
const listeners = new Set<() => void>();

function getSnapshot(): LearningFocus {
  current ??= readFocus();
  return current;
}

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== LEARNING_FOCUS_STORAGE_KEY && event.key !== null) return;
    current = readFocus();
    emit();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function setLearningFocusCategories(categories: readonly LearningCategory[]): boolean {
  const next = learningFocusSchema.safeParse({ version: 1, categories });
  if (!next.success) return false;
  try {
    window.localStorage.setItem(LEARNING_FOCUS_STORAGE_KEY, JSON.stringify(next.data));
  } catch {
    return false;
  }
  current = next.data;
  emit();
  return true;
}

export function useLearningFocus() {
  const focus = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_LEARNING_FOCUS);
  return { focus, setCategories: setLearningFocusCategories } as const;
}
