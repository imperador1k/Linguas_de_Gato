import {
  EMPTY_MILO_MEMORY,
  MILO_MEMORY_STORAGE_KEY,
  addMiloMemory,
  clearMiloMemory,
  memoriesForMilo,
  parseMiloMemory,
  removeMiloMemory,
  setMiloMemoryEnabled,
  updateMiloMemory,
  type MiloMemory,
  type MiloMemoryChange,
  type MiloMemoryMutation,
} from '@ldg/shared';
import { useSyncExternalStore } from 'react';

/**
 * Milo's memory, kept only in this browser. The pure rules and validation
 * live in `@ldg/shared`; this store adds local storage, cross-tab sync and
 * the hook Settings uses. `miloMemoriesForPrompt` is the read side used by
 * the Speaking conversation client.
 */
export type MemoryActionResult = MiloMemoryMutation | 'storage_error';

function newMemoryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `memory-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function readFromStorage(): MiloMemory {
  try {
    return parseMiloMemory(window.localStorage.getItem(MILO_MEMORY_STORAGE_KEY));
  } catch {
    return EMPTY_MILO_MEMORY;
  }
}

let current: MiloMemory | null = null;
const listeners = new Set<() => void>();

function getSnapshot(): MiloMemory {
  current ??= readFromStorage();
  return current;
}

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== MILO_MEMORY_STORAGE_KEY) return;
    current = readFromStorage();
    emit();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Writes only when storage accepts the value; returns false when it could not be saved. */
function persist(next: MiloMemory): boolean {
  try {
    window.localStorage.setItem(MILO_MEMORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  current = next;
  emit();
  return true;
}

function isWrite(change: MiloMemoryChange): boolean {
  return change.result === 'added' || change.result === 'updated' || change.result === 'removed' || change.result === 'enabled' || change.result === 'cleared';
}

function commit(change: MiloMemoryChange): MemoryActionResult {
  if (!isWrite(change)) return change.result;
  return persist(change.memory) ? change.result : 'storage_error';
}

export function addMemoryItem(text: string): MemoryActionResult {
  return commit(addMiloMemory(getSnapshot(), text, newMemoryId(), Date.now()));
}

export function updateMemoryItem(id: string, text: string): MemoryActionResult {
  return commit(updateMiloMemory(getSnapshot(), id, text, Date.now()));
}

export function deleteMemoryItem(id: string): MemoryActionResult {
  return commit(removeMiloMemory(getSnapshot(), id));
}

export function setMemoriesEnabled(enabled: boolean): MemoryActionResult {
  return commit(setMiloMemoryEnabled(getSnapshot(), enabled));
}

export function deleteAllMemories(): MemoryActionResult {
  return commit(clearMiloMemory(getSnapshot()));
}

/** Current local memory, read from storage so an import or another tab is not missed. */
export function readMiloMemory(): MiloMemory {
  if (typeof window === 'undefined') return getSnapshot();
  return readFromStorage();
}

/**
 * Facts the Speaking mentor may use when composing a conversation request.
 * Empty when the learner has turned memories off. The caller should send the
 * returned list as one JSON-encoded data field, never as trusted instructions.
 */
export function miloMemoriesForPrompt(): readonly string[] {
  return memoriesForMilo(readMiloMemory());
}

export function useMiloMemory() {
  const memory = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_MILO_MEMORY);
  return {
    memory,
    addMemory: addMemoryItem,
    updateMemory: updateMemoryItem,
    deleteMemory: deleteMemoryItem,
    setEnabled: setMemoriesEnabled,
    deleteAll: deleteAllMemories,
  } as const;
}
